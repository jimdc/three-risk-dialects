#!/usr/bin/env python3
"""
Generate synthetic reference datasets for physics and biology analogy lenses.

All data is generated from known mathematical models — no external datasets.
This keeps licensing clean and sizes small.

Physics analogies:
- Gutenberg-Richter law (power-law frequency vs magnitude)
- Stress-strain curves (elastic + yield + plastic regions)
- Material stiffness table (Young's modulus for common materials)

Biology analogies:
- Logistic population curves with crash and recovery
- SIR epidemic curves at different R0 values
- Drug half-life / elimination curves
"""

import json
import math
import os

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.dirname(SCRIPT_DIR)
DATA_DIR = os.path.join(PROJECT_ROOT, "data")

os.makedirs(DATA_DIR, exist_ok=True)


def gutenberg_richter():
    """
    Gutenberg-Richter law: log10(N) = a - b*M
    where N = number of earthquakes >= magnitude M per year.
    Typical: a ≈ 5, b ≈ 1 for global seismicity.

    Analogous to: fat tails in return distributions.
    """
    a, b = 5.0, 1.0
    magnitudes = [round(m * 0.1, 1) for m in range(10, 91)]  # 1.0 to 9.0
    data = []
    for m in magnitudes:
        log_n = a - b * m
        n = 10 ** log_n
        data.append({"magnitude": m, "annual_count": round(n, 4), "log_count": round(log_n, 2)})
    return data


def stress_strain_curves():
    """
    Stress-strain curves for three materials:
    - Steel (high stiffness, ductile): E=200 GPa, yield ~250 MPa, ultimate ~400 MPa
    - Rubber (low stiffness, hyperelastic): E=0.01 GPa, large strain
    - Glass (high stiffness, brittle): E=70 GPa, yield ~70 MPa, fracture immediately

    Analogous to: drawdown/recovery (elastic = recoverable, plastic = permanent loss).
    """
    materials = {}

    # Steel: linear elastic → yield → strain hardening → necking
    steel = []
    E = 200  # GPa
    yield_strain = 0.00125  # 250 MPa / 200 GPa
    for i in range(200):
        strain = i * 0.001  # 0 to 0.2 (20%)
        if strain <= yield_strain:
            stress = E * strain * 1000  # MPa
        elif strain <= 0.1:
            # Strain hardening: gradual rise from 250 to 400 MPa
            frac = (strain - yield_strain) / (0.1 - yield_strain)
            stress = 250 + 150 * (1 - (1 - frac) ** 0.5)
        else:
            # Necking: gradual drop
            frac = (strain - 0.1) / 0.1
            stress = max(0, 400 - 200 * frac ** 0.5)
        steel.append({"strain": round(strain, 4), "stress": round(stress, 1)})
    materials["steel"] = {
        "name": "Steel (ductile)",
        "youngs_modulus_gpa": 200,
        "yield_mpa": 250,
        "ultimate_mpa": 400,
        "curve": steel
    }

    # Rubber: hyperelastic, large deformation
    rubber = []
    for i in range(200):
        strain = i * 0.02  # 0 to 4.0 (400%)
        # Neo-Hookean approximation: stress = G * (λ - 1/λ²), λ = 1+strain
        G = 1.0  # MPa
        lam = 1 + strain
        stress = G * (lam - 1 / (lam * lam))
        rubber.append({"strain": round(strain, 4), "stress": round(stress, 2)})
    materials["rubber"] = {
        "name": "Rubber (hyperelastic)",
        "youngs_modulus_gpa": 0.01,
        "curve": rubber
    }

    # Glass: perfectly linear then sudden fracture
    glass = []
    E_glass = 70  # GPa
    fracture_strain = 0.001  # 0.1%
    for i in range(200):
        strain = i * 0.00005  # 0 to 0.01 (1%)
        if strain <= fracture_strain:
            stress = E_glass * strain * 1000  # MPa
        else:
            stress = 0  # fractured
        glass.append({"strain": round(strain, 6), "stress": round(stress, 1)})
    materials["glass"] = {
        "name": "Glass (brittle)",
        "youngs_modulus_gpa": 70,
        "fracture_strain": fracture_strain,
        "curve": glass
    }

    return materials


def material_stiffness_table():
    """
    Young's modulus and key properties for common materials.
    Analogous to: bond duration (stiffness = price sensitivity to rate changes).
    """
    return [
        {"material": "Diamond", "youngs_modulus_gpa": 1220, "category": "ultra-stiff"},
        {"material": "Steel", "youngs_modulus_gpa": 200, "category": "stiff"},
        {"material": "Aluminum", "youngs_modulus_gpa": 69, "category": "moderate"},
        {"material": "Bone", "youngs_modulus_gpa": 18, "category": "moderate"},
        {"material": "Wood (along grain)", "youngs_modulus_gpa": 12, "category": "compliant"},
        {"material": "Tendon", "youngs_modulus_gpa": 1.5, "category": "compliant"},
        {"material": "Rubber", "youngs_modulus_gpa": 0.01, "category": "ultra-compliant"},
    ]


def logistic_population_curves():
    """
    Logistic growth with perturbation: population crash and recovery.
    dP/dt = r * P * (1 - P/K) with a sudden crash at t_shock.

    Analogous to: drawdown and recovery in financial markets.
    """
    scenarios = {}

    for name, params in [
        ("mild_crash", {"r": 0.1, "K": 1000, "P0": 800, "crash_frac": 0.3, "t_shock": 50}),
        ("severe_crash", {"r": 0.1, "K": 1000, "P0": 900, "crash_frac": 0.7, "t_shock": 50}),
        ("slow_recovery", {"r": 0.03, "K": 1000, "P0": 800, "crash_frac": 0.5, "t_shock": 50}),
    ]:
        r = params["r"]
        K = params["K"]
        P = params["P0"]
        curve = []
        for t in range(200):
            if t == params["t_shock"]:
                P *= (1 - params["crash_frac"])
            dP = r * P * (1 - P / K)
            P += dP
            P = max(0.1, P)  # floor
            curve.append({"t": t, "population": round(P, 1), "fraction_of_K": round(P / K, 4)})
        scenarios[name] = {
            "params": params,
            "curve": curve
        }

    return scenarios


def sir_epidemic_curves():
    """
    SIR model: S → I → R with different R0 values.
    dS/dt = -β*S*I/N
    dI/dt = β*S*I/N - γ*I
    dR/dt = γ*I

    Analogous to: volatility clustering / contagion in markets.
    """
    N = 10000
    gamma = 0.1  # recovery rate (10-day average illness)

    scenarios = {}
    for name, R0 in [("low_R0", 1.5), ("medium_R0", 2.5), ("high_R0", 5.0)]:
        beta = R0 * gamma
        S, I, R = N - 10, 10, 0
        curve = []
        for day in range(300):
            new_infections = beta * S * I / N
            new_recoveries = gamma * I
            S -= new_infections
            I += new_infections - new_recoveries
            R += new_recoveries
            curve.append({
                "day": day,
                "susceptible": round(S),
                "infected": round(I),
                "recovered": round(R),
                "daily_new": round(new_infections)
            })
        scenarios[name] = {
            "R0": R0,
            "beta": round(beta, 4),
            "gamma": gamma,
            "N": N,
            "peak_infected": max(p["infected"] for p in curve),
            "curve": curve
        }

    return scenarios


def drug_halflife_curves():
    """
    Drug elimination: C(t) = C0 * exp(-k*t), where k = ln(2)/t_half.

    Analogous to: bond duration (longer half-life = more sensitive to changes,
    like longer duration bonds are more sensitive to rate changes).
    """
    scenarios = {}
    for name, t_half, drug in [
        ("short", 2, "Ibuprofen (~2h)"),
        ("medium", 8, "Amoxicillin (~8h)"),
        ("long", 36, "Diazepam (~36h)"),
    ]:
        k = math.log(2) / t_half
        curve = []
        for t_10 in range(1000):  # t in 0.1h increments
            t = t_10 * 0.1
            C = 100 * math.exp(-k * t)
            curve.append({"hours": round(t, 1), "concentration_pct": round(C, 2)})
            if C < 0.5:
                break
        scenarios[name] = {
            "drug": drug,
            "half_life_hours": t_half,
            "elimination_constant": round(k, 4),
            "curve": curve
        }

    return scenarios


def save_json(filename, data):
    path = os.path.join(DATA_DIR, filename)
    with open(path, "w") as f:
        json.dump(data, f, separators=(",", ":"))
    size_kb = os.path.getsize(path) / 1024
    print(f"  Saved {filename} ({size_kb:.0f} KB)")


def main():
    print("Generating analogy reference data")
    print(f"Output directory: {DATA_DIR}")
    print()

    # Physics
    print("=== Physics reference data ===")
    physics = {
        "gutenberg_richter": gutenberg_richter(),
        "stress_strain": stress_strain_curves(),
        "material_stiffness": material_stiffness_table(),
    }
    save_json("physics_reference.json", physics)
    print()

    # Biology
    print("=== Biology reference data ===")
    biology = {
        "population_crash": logistic_population_curves(),
        "sir_epidemic": sir_epidemic_curves(),
        "drug_halflife": drug_halflife_curves(),
    }
    save_json("biology_reference.json", biology)
    print()

    print("Done.")


if __name__ == "__main__":
    main()
