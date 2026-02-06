/**
 * Quiz engine.
 *
 * Design rules (per "Make It Stick"):
 * - Predict-then-reveal format preferred.
 * - Every wrong answer gets a mechanistic explanation.
 * - Questions test understanding of mechanisms, not recall.
 * - Each question maps to a specific misconception.
 *
 * No scoring, no gamification, no streaks.
 *
 * All text fields accept either plain strings or {jargon, plain}
 * objects for the jargon toggle feature.
 */

import { t, onModeChange } from "../../shared/i18n/jargon-toggle.js";

/**
 * Quiz question specification.
 * @typedef {object} QuizQuestion
 * @property {string} id - Unique question ID
 * @property {string|{jargon: string, plain: string}} question - The question text
 * @property {string|{jargon: string, plain: string}} misconception - The specific misconception this question targets
 * @property {Array<{label: string|{jargon: string, plain: string}, value: string}>} options - Answer choices
 * @property {string} correctValue - The correct answer's value
 * @property {string|{jargon: string, plain: string}} explanation - Why the correct answer is correct (mechanism)
 * @property {Object<string, string|{jargon: string, plain: string}>} wrongExplanations - Per-option explanations for wrong answers
 */

/**
 * Create a quiz section.
 *
 * @param {string|{jargon: string, plain: string}} title - Quiz section title
 * @param {QuizQuestion[]} questions - Array of question specs
 * @returns {HTMLElement} Quiz container element
 */
export function createQuiz(title, questions) {
  const container = document.createElement("div");
  container.className = "quiz-section";

  const heading = document.createElement("h2");
  heading.textContent = t(title);
  container.appendChild(heading);

  const intro = document.createElement("p");
  intro.className = "quiz-intro";
  intro.textContent = "Answer each question before revealing the result. The goal is to test your prediction, not your memory.";
  container.appendChild(intro);

  for (const q of questions) {
    container.appendChild(createQuestionElement(q));
  }

  onModeChange(() => {
    heading.textContent = t(title);
  });

  return container;
}

/**
 * Create a single question element.
 *
 * @param {QuizQuestion} q - Question specification
 * @returns {HTMLElement} Question element
 */
function createQuestionElement(q) {
  const questionDiv = document.createElement("div");
  questionDiv.className = "quiz-question";
  questionDiv.id = `quiz-${q.id}`;

  // Misconception target
  const misconceptionTag = document.createElement("div");
  misconceptionTag.className = "quiz-misconception-tag";
  misconceptionTag.textContent = `Tests: ${t(q.misconception)}`;

  // Question text
  const questionText = document.createElement("p");
  questionText.className = "quiz-question-text";
  questionText.textContent = t(q.question);

  // Options
  const optionsDiv = document.createElement("div");
  optionsDiv.className = "quiz-options";

  let selectedValue = null;
  let isAnswered = false;

  const optionBtns = [];
  for (const opt of q.options) {
    const btn = document.createElement("button");
    btn.className = "quiz-option";
    btn.textContent = t(opt.label);
    btn.dataset.value = opt.value;

    btn.addEventListener("click", () => {
      // Deselect previous
      optionsDiv.querySelectorAll(".quiz-option").forEach((b) => {
        b.classList.remove("selected");
      });
      btn.classList.add("selected");
      selectedValue = opt.value;
      submitBtn.disabled = false;
    });

    optionBtns.push(btn);
    optionsDiv.appendChild(btn);
  }

  // Submit button
  const submitBtn = document.createElement("button");
  submitBtn.className = "quiz-submit";
  submitBtn.textContent = "Check answer";
  submitBtn.disabled = true;

  // Feedback area
  const feedbackDiv = document.createElement("div");
  feedbackDiv.className = "quiz-feedback";
  feedbackDiv.style.display = "none";

  function renderFeedback() {
    if (!isAnswered) return;

    const isCorrect = selectedValue === q.correctValue;
    feedbackDiv.className = `quiz-feedback ${isCorrect ? "correct" : "incorrect"}`;

    if (isCorrect) {
      feedbackDiv.innerHTML = `
        <div class="feedback-header">Correct.</div>
        <div class="feedback-explanation">${t(q.explanation)}</div>
      `;
    } else {
      const wrongExp = t(q.wrongExplanations[selectedValue]) || "This answer reflects a common misunderstanding of the mechanism.";
      const correctLabel = t(q.options.find((o) => o.value === q.correctValue).label);
      feedbackDiv.innerHTML = `
        <div class="feedback-header">Incorrect.</div>
        <div class="feedback-wrong-reason">${wrongExp}</div>
        <div class="feedback-correct">The correct answer: ${correctLabel}</div>
        <div class="feedback-explanation">${t(q.explanation)}</div>
      `;
    }
  }

  submitBtn.addEventListener("click", () => {
    if (!selectedValue) return;

    isAnswered = true;
    feedbackDiv.style.display = "block";
    renderFeedback();

    // Disable further interaction
    submitBtn.disabled = true;
    optionsDiv.querySelectorAll(".quiz-option").forEach((b) => {
      b.disabled = true;
      if (b.dataset.value === q.correctValue) {
        b.classList.add("correct-answer");
      }
    });
  });

  // Re-render text when jargon mode changes
  onModeChange(() => {
    misconceptionTag.textContent = `Tests: ${t(q.misconception)}`;
    questionText.textContent = t(q.question);
    optionBtns.forEach((btn, i) => {
      btn.textContent = t(q.options[i].label);
    });
    renderFeedback();
  });

  questionDiv.appendChild(misconceptionTag);
  questionDiv.appendChild(questionText);
  questionDiv.appendChild(optionsDiv);
  questionDiv.appendChild(submitBtn);
  questionDiv.appendChild(feedbackDiv);

  return questionDiv;
}

/**
 * Create a prediction quiz: learner predicts an outcome,
 * then the visualization reveals the actual result.
 *
 * @param {object} opts
 * @param {string} opts.id - Unique ID
 * @param {string|{jargon: string, plain: string}} opts.prompt - What the learner should predict
 * @param {Array<{label: string|{jargon: string, plain: string}, value: string}>} opts.options - Prediction choices
 * @param {function} opts.onPredict - Callback(selectedValue) when prediction is made
 * @param {string|{jargon: string, plain: string}} opts.misconception - What misconception this tests
 * @returns {{element: HTMLElement, reveal: function(correctValue: string, explanation: string|{jargon: string, plain: string})}}
 */
export function createPredictionQuiz(opts) {
  const { id, prompt, options, onPredict, misconception } = opts;

  const container = document.createElement("div");
  container.className = "quiz-prediction";
  container.id = `predict-${id}`;

  const promptEl = document.createElement("p");
  promptEl.className = "prediction-prompt";
  promptEl.textContent = t(prompt);
  container.appendChild(promptEl);

  const optionsDiv = document.createElement("div");
  optionsDiv.className = "quiz-options";

  let selectedValue = null;
  let revealData = null;

  const optionBtns = [];
  for (const opt of options) {
    const btn = document.createElement("button");
    btn.className = "quiz-option";
    btn.textContent = t(opt.label);
    btn.dataset.value = opt.value;

    btn.addEventListener("click", () => {
      optionsDiv.querySelectorAll(".quiz-option").forEach((b) => b.classList.remove("selected"));
      btn.classList.add("selected");
      selectedValue = opt.value;
      confirmBtn.disabled = false;
    });

    optionBtns.push(btn);
    optionsDiv.appendChild(btn);
  }

  const confirmBtn = document.createElement("button");
  confirmBtn.className = "quiz-submit";
  confirmBtn.textContent = "Lock in prediction";
  confirmBtn.disabled = true;

  const feedbackDiv = document.createElement("div");
  feedbackDiv.className = "quiz-feedback";
  feedbackDiv.style.display = "none";

  function renderRevealFeedback() {
    if (!revealData) return;
    const { correctValue, explanation } = revealData;
    const isCorrect = selectedValue === correctValue;
    feedbackDiv.className = `quiz-feedback ${isCorrect ? "correct" : "incorrect"}`;

    if (isCorrect) {
      feedbackDiv.innerHTML = `
        <div class="feedback-header">Your prediction was correct.</div>
        <div class="feedback-explanation">${t(explanation)}</div>
      `;
    } else {
      feedbackDiv.innerHTML = `
        <div class="feedback-header">Your prediction was wrong.</div>
        <div class="feedback-explanation">${t(explanation)}</div>
        <div class="feedback-misconception">This question targets: ${t(misconception)}</div>
      `;
    }
  }

  confirmBtn.addEventListener("click", () => {
    if (!selectedValue) return;
    confirmBtn.disabled = true;
    optionsDiv.querySelectorAll(".quiz-option").forEach((b) => { b.disabled = true; });
    if (onPredict) onPredict(selectedValue);
  });

  container.appendChild(optionsDiv);
  container.appendChild(confirmBtn);
  container.appendChild(feedbackDiv);

  // Re-render text when jargon mode changes
  onModeChange(() => {
    promptEl.textContent = t(prompt);
    optionBtns.forEach((btn, i) => {
      btn.textContent = t(options[i].label);
    });
    renderRevealFeedback();
  });

  function reveal(correctValue, explanation) {
    revealData = { correctValue, explanation };
    feedbackDiv.style.display = "block";
    renderRevealFeedback();

    optionsDiv.querySelectorAll(".quiz-option").forEach((b) => {
      if (b.dataset.value === correctValue) b.classList.add("correct-answer");
    });
  }

  return { element: container, reveal };
}
