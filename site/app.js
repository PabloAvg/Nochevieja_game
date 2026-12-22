import { challenges } from "./challenges.js";
import { STORAGE_KEY, newGame, restoreGame, remainingTime, changeMission, completeMission, answerQuestion, nextAfterAnswer, hasUnseenChallenges } from "./game.js";

const elements = {
  score: document.querySelector("#score"),
  mission: document.querySelector("#mission"),
  missionCard: document.querySelector("#mission-card"),
  challengeType: document.querySelector("#challenge-type"),
  instruction: document.querySelector("#instruction"),
  answers: document.querySelector("#answers"),
  feedback: document.querySelector("#answer-feedback"),
  next: document.querySelector("#next"),
  change: document.querySelector("#change"),
  complete: document.querySelector("#complete"),
  cooldown: document.querySelector("#cooldown"),
  warning: document.querySelector("#storage-warning"),
  reset: document.querySelector("#reset"),
  resetDialog: document.querySelector("#reset-dialog"),
  resetForm: document.querySelector("#reset-form"),
  resetConfirmation: document.querySelector("#reset-confirmation"),
  confirmReset: document.querySelector("#confirm-reset"),
  cancelReset: document.querySelector("#cancel-reset"),
  dialog: document.querySelector("#celebration"),
  celebrationTitle: document.querySelector("#celebration-title"),
  celebrationMessage: document.querySelector("#celebration-message"),
  celebrationPoints: document.querySelector("#celebration-points"),
  close: document.querySelector("#close-celebration")
};

let state;
let storageAvailable = true;
try {
  state = restoreGame(localStorage.getItem(STORAGE_KEY), challenges);
} catch (error) {
  console.error("Could not restore the saved game:", error);
  storageAvailable = false;
  state = newGame(challenges);
  elements.warning.textContent = "No se ha podido recuperar o guardar la partida. Podrás jugar, pero el progreso podría perderse al recargar.";
  elements.warning.hidden = false;
}

function save() {
  if (!storageAvailable) return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (error) {
    console.error("Could not save the game:", error);
    storageAvailable = false;
    elements.warning.hidden = false;
  }
}

function renderCooldown() {
  const now = Date.now();
  const remaining = remainingTime(state, now);
  const exhausted = state.mission === null;
  const hasUnseen = hasUnseenChallenges(challenges, state.seen);
  elements.complete.disabled = exhausted;
  elements.answers.querySelectorAll("button").forEach(button => { button.disabled = state.answer !== null; });
  elements.change.disabled = exhausted || state.answer !== null || !hasUnseen || remaining > 0;
  if (exhausted) {
    elements.cooldown.textContent = "Has terminado todos los retos. Reinicia para volver a jugar.";
  } else if (state.answer !== null) {
    elements.cooldown.textContent = "Pulsa continuar para ver el siguiente reto.";
  } else if (!hasUnseen) {
    elements.cooldown.textContent = "Este es el último reto disponible.";
  } else if (remaining > 0) {
    const seconds = Math.ceil(remaining / 1000);
    elements.cooldown.textContent = `Podrás cambiarlo en ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")} min`;
  } else {
    elements.cooldown.textContent = "Puedes cambiar de reto una vez cada 5 minutos.";
  }
}

function answer(index) {
  const previous = state;
  try {
    state = answerQuestion(state, challenges, index);
  } catch (error) {
    console.error("Could not answer the question:", error);
    elements.warning.textContent = "No se puede actualizar la puntuación de esta partida.";
    elements.warning.hidden = false;
    return;
  }
  if (state === previous) return;
  save();
  render();
  if (index === 0) showCelebration("question");
}

function showCelebration(kind) {
  const question = kind === "question";
  elements.celebrationTitle.textContent = question ? "¡Respuesta correcta!" : "¡Misión cumplida!";
  elements.celebrationMessage.textContent = question ? "¡Has acertado!" : "La mesa da fe. ¡Buen trabajo!";
  elements.celebrationPoints.textContent = question ? "+100" : "+200";
  elements.dialog.showModal();
}

function render() {
  const challenge = challenges.find(item => item.id === state.mission);
  const question = challenge?.kind === "question";
  elements.score.textContent = state.score.toLocaleString("es-ES");
  elements.mission.textContent = challenge?.text ?? "¡Has visto todas las misiones y preguntas!";
  elements.challengeType.textContent = challenge
    ? question ? `${challenge.emoji} PREGUNTA · +100 / −100 PUNTOS` : "✦ MISIÓN · +200 PUNTOS"
    : "";
  elements.missionCard.style.setProperty("--challenge-accent", question ? challenge.color : "#e2b65f");
  elements.instruction.hidden = question || !challenge;
  elements.complete.hidden = question || !challenge;
  elements.next.hidden = !question || state.answer === null;
  elements.answers.replaceChildren();
  elements.feedback.textContent = "";
  if (question) {
    for (const index of state.order) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "answer-button";
      button.textContent = challenge.options[index];
      if (state.answer !== null) {
        if (index === 0) button.classList.add("correct");
        else if (index === state.answer) button.classList.add("incorrect");
      }
      button.addEventListener("click", () => answer(index));
      elements.answers.append(button);
    }
    if (state.answer !== null) {
      elements.feedback.textContent = state.answer === 0
        ? "¡Correcto! +100 puntos"
        : `No es esa. La respuesta correcta es: ${challenge.options[0]}. −100 puntos`;
    }
  }
  renderCooldown();
}

elements.change.addEventListener("click", () => {
  state = changeMission(state, challenges, Date.now());
  save();
  render();
});

elements.complete.addEventListener("click", () => {
  const previous = state;
  try {
    state = completeMission(state, challenges);
  } catch (error) {
    console.error("Could not complete the mission:", error);
    elements.warning.textContent = "No se puede actualizar la puntuación de esta partida.";
    elements.warning.hidden = false;
    return;
  }
  if (state === previous) {
    render();
    return;
  }
  save();
  render();
  showCelebration("mission");
});

elements.next.addEventListener("click", () => {
  state = nextAfterAnswer(state, challenges);
  save();
  render();
});
elements.close.addEventListener("click", () => elements.dialog.close());
elements.reset.addEventListener("click", () => {
  elements.resetForm.reset();
  elements.confirmReset.disabled = true;
  elements.resetDialog.showModal();
  elements.resetConfirmation.focus();
});
elements.resetConfirmation.addEventListener("input", () => {
  elements.confirmReset.disabled = elements.resetConfirmation.value !== "REINICIAR";
});
elements.resetForm.addEventListener("submit", event => {
  event.preventDefault();
  if (elements.resetConfirmation.value !== "REINICIAR") return;
  state = newGame(challenges);
  storageAvailable = true;
  elements.warning.hidden = true;
  save();
  render();
  elements.resetDialog.close();
});
elements.cancelReset.addEventListener("click", () => elements.resetDialog.close());
document.addEventListener("visibilitychange", renderCooldown);
save();
render();
setInterval(renderCooldown, 1000);
