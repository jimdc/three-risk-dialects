#!/usr/bin/env python3
"""
Fetch historical market data for Interactive Mechanism Labs.

Sources:
- Yahoo Finance (via yfinance): S&P 500, Nasdaq, BTC, bond ETFs
- FRED (via fredapi or direct CSV): Treasury yields

Output: JSON files in data/ directory, ready for build-time inlining.

All data is public, freely available, and used for educational purposes.
"""

import json
import os
import sys
from datetime import datetime, timedelta

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.dirname(SCRIPT_DIR)
DATA_DIR = os.path.join(PROJECT_ROOT, "data")

os.makedirs(DATA_DIR, exist_ok=True)


def fetch_yahoo(ticker, name, start="1990-01-01"):
    """Fetch daily close prices from Yahoo Finance via yfinance."""
    import yfinance as yf

    print(f"  Fetching {name} ({ticker}) from Yahoo Finance...")
    df = yf.download(ticker, start=start, auto_adjust=True, progress=False)

    if df.empty:
        print(f"    WARNING: No data for {ticker}")
        return None

    # Handle MultiIndex columns from yfinance
    if hasattr(df.columns, 'levels'):
        df.columns = df.columns.get_level_values(0)

    prices = []
    for date, row in df.iterrows():
        prices.append({
            "date": date.strftime("%Y-%m-%d"),
            "close": round(float(row["Close"]), 2),
        })

    print(f"    Got {len(prices)} data points ({prices[0]['date']} to {prices[-1]['date']})")
    return prices


def fetch_fred_yields():
    """
    Fetch Treasury yield curve data from FRED via direct CSV download.
    Series: DGS1MO, DGS3MO, DGS6MO, DGS1, DGS2, DGS3, DGS5, DGS7, DGS10, DGS20, DGS30
    """
    import urllib.request
    import csv
    from io import StringIO

    maturities = {
        "1m": "DGS1MO",
        "3m": "DGS3MO",
        "6m": "DGS6MO",
        "1y": "DGS1",
        "2y": "DGS2",
        "3y": "DGS3",
        "5y": "DGS5",
        "7y": "DGS7",
        "10y": "DGS10",
        "20y": "DGS20",
        "30y": "DGS30",
    }

    all_series = {}
    for label, series_id in maturities.items():
        url = f"https://fred.stlouisfed.org/graph/fredgraph.csv?id={series_id}&cosd=1990-01-01"
        print(f"  Fetching Treasury {label} ({series_id}) from FRED...")
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
            resp = urllib.request.urlopen(req, timeout=30)
            text = resp.read().decode("utf-8")
            reader = csv.DictReader(StringIO(text))
            data = {}
            for row in reader:
                date = row.get("DATE") or row.get("observation_date", "")
                val = row.get(series_id, "")
                if val and val != ".":
                    try:
                        data[date] = round(float(val), 2)
                    except ValueError:
                        pass
            all_series[label] = data
            print(f"    Got {len(data)} data points for {label}")
        except Exception as e:
            print(f"    ERROR fetching {series_id}: {e}")
            all_series[label] = {}

    # Build date-indexed yield curve snapshots
    # Collect all dates that have at least 5 maturities
    all_dates = set()
    for data in all_series.values():
        all_dates.update(data.keys())

    sorted_dates = sorted(all_dates)
    maturity_keys = list(maturities.keys())

    curves = []
    for date in sorted_dates:
        curve = {}
        for label in maturity_keys:
            if date in all_series[label]:
                curve[label] = all_series[label][date]
        if len(curve) >= 5:
            curves.append({"date": date, "yields": curve})

    print(f"    Built {len(curves)} yield curve snapshots")
    return {"maturities": maturity_keys, "curves": curves}


def fetch_order_book_snapshot():
    """
    Fetch a live order book snapshot from a public crypto exchange API.
    Using Coinbase (no auth needed for public endpoints).
    """
    import urllib.request

    products = [
        ("BTC-USD", "Bitcoin (liquid)"),
        ("SHIB-USD", "Shiba Inu (thin)"),
    ]

    snapshots = {}
    for product_id, label in products:
        url = f"https://api.exchange.coinbase.com/products/{product_id}/book?level=2"
        print(f"  Fetching order book for {label} ({product_id})...")
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
            resp = urllib.request.urlopen(req, timeout=15)
            data = json.loads(resp.read())

            # Format: bids/asks are [price, size, num_orders]
            bids = [{"price": float(b[0]), "size": float(b[1])} for b in data.get("bids", [])[:50]]
            asks = [{"price": float(a[0]), "size": float(a[1])} for a in data.get("asks", [])[:50]]

            snapshots[product_id] = {
                "label": label,
                "bids": bids,
                "asks": asks,
                "timestamp": datetime.utcnow().isoformat() + "Z",
            }
            print(f"    Got {len(bids)} bid levels, {len(asks)} ask levels")
        except Exception as e:
            print(f"    ERROR: {e}")

    return snapshots


def fetch_fred_series(series_id, label, start="1990-01-01"):
    """Fetch a single FRED series as date->value dict."""
    import urllib.request
    import csv
    from io import StringIO

    url = f"https://fred.stlouisfed.org/graph/fredgraph.csv?id={series_id}&cosd={start}"
    print(f"  Fetching {label} ({series_id}) from FRED...")
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
        resp = urllib.request.urlopen(req, timeout=30)
        text = resp.read().decode("utf-8")
        reader = csv.DictReader(StringIO(text))
        data = []
        for row in reader:
            date = row.get("DATE") or row.get("observation_date", "")
            val = row.get(series_id, "")
            if val and val != ".":
                try:
                    data.append({"date": date, "value": round(float(val), 4)})
                except ValueError:
                    pass
        print(f"    Got {len(data)} data points")
        return data
    except Exception as e:
        print(f"    ERROR: {e}")
        return []


def fetch_fed_funds_rate():
    """Fetch effective federal funds rate (daily) from FRED."""
    return fetch_fred_series("DFF", "Fed Funds Rate", "1990-01-01")


def fetch_vix():
    """Fetch CBOE VIX from Yahoo Finance."""
    return fetch_yahoo("^VIX", "CBOE VIX", "1990-01-01")


def compute_annual_returns(prices_data):
    """Compute annual returns from daily price data for each asset."""
    annual = {}
    for key, asset in prices_data.items():
        prices = asset["prices"]
        if not prices:
            continue

        # Group by year
        years = {}
        for p in prices:
            yr = p["date"][:4]
            if yr not in years:
                years[yr] = []
            years[yr].append(p["close"])

        returns = []
        sorted_years = sorted(years.keys())
        for yr in sorted_years:
            vals = years[yr]
            if len(vals) >= 20:  # need enough data points
                ret = (vals[-1] / vals[0] - 1) * 100
                returns.append({"year": int(yr), "return": round(ret, 2)})

        annual[key] = {"name": asset["name"], "returns": returns}
        print(f"    {asset['name']}: {len(returns)} annual returns")

    return annual


def save_json(filename, data):
    path = os.path.join(DATA_DIR, filename)
    with open(path, "w") as f:
        json.dump(data, f, separators=(",", ":"))
    size_kb = os.path.getsize(path) / 1024
    print(f"  Saved {filename} ({size_kb:.0f} KB)")


def main():
    print("Fetching data for Interactive Mechanism Labs")
    print(f"Output directory: {DATA_DIR}")
    print()

    # Check for yfinance
    try:
        import yfinance
    except ImportError:
        print("Installing yfinance...")
        os.system(f"{sys.executable} -m pip install yfinance -q")
        import yfinance

    # 1. Equity/crypto prices for drawdown lab
    print("=== Price data (drawdown lab) ===")
    assets = {}

    sp500 = fetch_yahoo("^GSPC", "S&P 500", "1990-01-01")
    if sp500:
        assets["sp500"] = {"name": "S&P 500", "prices": sp500}

    nasdaq = fetch_yahoo("^IXIC", "Nasdaq Composite", "1990-01-01")
    if nasdaq:
        assets["nasdaq"] = {"name": "Nasdaq Composite", "prices": nasdaq}

    btc = fetch_yahoo("BTC-USD", "Bitcoin", "2014-01-01")
    if btc:
        assets["btc"] = {"name": "Bitcoin", "prices": btc}

    nikkei = fetch_yahoo("^N225", "Nikkei 225", "1990-01-01")
    if nikkei:
        assets["nikkei"] = {"name": "Nikkei 225", "prices": nikkei}

    save_json("prices.json", assets)
    print()

    # 2. Bond ETF prices for duration lab
    print("=== Bond ETF data (duration lab) ===")
    bond_etfs = {}

    shy = fetch_yahoo("SHY", "iShares 1-3 Year Treasury (SHY)", "2002-01-01")
    if shy:
        bond_etfs["SHY"] = {"name": "SHY (1-3yr Treasury)", "prices": shy}

    ief = fetch_yahoo("IEF", "iShares 7-10 Year Treasury (IEF)", "2002-01-01")
    if ief:
        bond_etfs["IEF"] = {"name": "IEF (7-10yr Treasury)", "prices": ief}

    tlt = fetch_yahoo("TLT", "iShares 20+ Year Treasury (TLT)", "2002-01-01")
    if tlt:
        bond_etfs["TLT"] = {"name": "TLT (20+yr Treasury)", "prices": tlt}

    save_json("bond_etfs.json", bond_etfs)
    print()

    # 3. Treasury yield curve data
    print("=== Treasury yield curve data ===")
    yields_data = fetch_fred_yields()
    save_json("treasury_yields.json", yields_data)
    print()

    # 4. Order book snapshots
    print("=== Order book snapshots ===")
    order_books = fetch_order_book_snapshot()
    save_json("order_books.json", order_books)
    print()

    # 5. Fed Funds Rate (regime overlay)
    print("=== Fed Funds Rate ===")
    fed_funds = fetch_fed_funds_rate()
    save_json("fed_funds.json", fed_funds)
    print()

    # 6. VIX (volatility regime indicator)
    print("=== VIX ===")
    vix = fetch_vix()
    if vix:
        save_json("vix.json", {"name": "CBOE VIX", "prices": vix})
    print()

    # 7. Annual returns (derived from existing price data)
    print("=== Annual returns ===")
    annual_returns = compute_annual_returns(assets)
    save_json("annual_returns.json", annual_returns)
    print()

    print("Data fetch complete.")
    print(f"Files in {DATA_DIR}:")
    for f in sorted(os.listdir(DATA_DIR)):
        size = os.path.getsize(os.path.join(DATA_DIR, f)) / 1024
        print(f"  {f} ({size:.0f} KB)")


if __name__ == "__main__":
    main()
