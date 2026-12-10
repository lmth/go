"use strict";

const form = document.querySelector("#prompt-form");
const question = document.querySelector("#question");
const counter = document.querySelector("#question-count");
const sharePanel = document.querySelector("#share-panel");
const shareLink = document.querySelector("#share-link");
const copyStatus = document.querySelector("#copy-status");
const previewLink = document.querySelector("#preview-link");
const compose = document.querySelector("#compose");
const receive = document.querySelector("#receive");
const help = document.querySelector("#help");
const invalidLink = document.querySelector("#invalid-link");
const typedQuestion = document.querySelector("#typed-question");
const cursor = document.querySelector("#cursor");
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

// The static <title> is neutral so that link previews reveal nothing.
document.title = "Let me prompt that for you";

let animationFrame;

// The question travels in the fragment as unpadded base64url UTF-8.
function encodePrompt(prompt) {
  const bytes = new TextEncoder().encode(prompt);
  return btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
}

function decodePrompt(fragment) {
  // Links created before the fragment was encoded used "#q=<question>".
  if (fragment.startsWith("q=")) {
    return new URLSearchParams(fragment).get("q") ?? "";
  }
  try {
    const binary = atob(fragment.replaceAll("-", "+").replaceAll("_", "/"));
    const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return "";
  }
}

function updateQuestion() {
  question.setCustomValidity("");
  counter.textContent = `${question.value.length} / ${question.maxLength}`;
  sharePanel.hidden = true;
}

question.addEventListener("input", updateQuestion);

for (const example of document.querySelectorAll("#examples button")) {
  example.addEventListener("click", () => {
    question.value = example.dataset.question;
    updateQuestion();
    question.focus();
  });
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const prompt = question.value.trim();
  if (!prompt) {
    question.setCustomValidity("Enter a question to create a share link.");
    question.reportValidity();
    return;
  }

  const url = new URL(window.location.href);
  url.search = "";
  url.hash = encodePrompt(prompt);
  shareLink.value = url.href;
  previewLink.href = url.href;
  copyStatus.textContent = "";
  invalidLink.hidden = true;
  sharePanel.hidden = false;
  shareLink.focus();
  shareLink.select();
});

document.querySelector("#copy-link").addEventListener("click", async () => {
  const link = shareLink.value;
  try {
    await navigator.clipboard.writeText(link);
    if (!sharePanel.hidden && shareLink.value === link) {
      copyStatus.textContent = "Link copied!";
    }
  } catch {
    if (!sharePanel.hidden && shareLink.value === link) {
      shareLink.focus();
      shareLink.select();
      copyStatus.textContent = "Copy the selected link using your browser.";
    }
  }
});

document.querySelector("#show-help").addEventListener("click", () => help.showModal());

function playQuestion(prompt) {
  typedQuestion.textContent = prompt;
  cursor.hidden = true;
  if (reduceMotion.matches) return;

  const characters = Array.from(prompt);
  const duration = Math.min(characters.length * 38, 2600);
  const started = performance.now();
  typedQuestion.textContent = "";
  cursor.hidden = false;

  function typeNextFrame(now) {
    const progress = Math.min((now - started) / duration, 1);
    const count = Math.floor(progress * characters.length);
    typedQuestion.textContent = characters.slice(0, count).join("");
    if (progress < 1 && !reduceMotion.matches) {
      animationFrame = requestAnimationFrame(typeNextFrame);
    } else {
      typedQuestion.textContent = prompt;
      cursor.hidden = true;
    }
  }

  animationFrame = requestAnimationFrame(typeNextFrame);
}

function showCurrentView() {
  cancelAnimationFrame(animationFrame);
  const fragment = window.location.hash.slice(1);
  const rawPrompt = decodePrompt(fragment);
  const prompt = rawPrompt.trim();
  const valid = Boolean(prompt && rawPrompt.length <= question.maxLength);

  compose.hidden = valid;
  receive.hidden = !valid;
  invalidLink.hidden = valid || !fragment;

  if (valid) {
    const destination = new URL("https://www.google.com/search");
    destination.search = new URLSearchParams({ q: prompt, udm: "50" }).toString();
    document.querySelector("#google-link").href = destination.href;
    document.querySelector("#full-question").textContent = prompt;
    playQuestion(prompt);
  }
}

window.addEventListener("hashchange", showCurrentView);
showCurrentView();
