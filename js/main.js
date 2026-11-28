import {
  getData,
  postData,
  patchData,
  deleteData
} from "./api.js";

const list = document.querySelector(".list");
const count = document.querySelector(".list-head__count");
const form = document.querySelector(".feedback-form");
const modal = document.querySelector("#modal");
const title = form.querySelector(".feedback-form__title");
const submitButton = document.querySelector("#feedback-button");

let feedbacks = [];
let likedItems = {};
const pendingLikes = new Set();
let editingFeedback = null;

localStorage.removeItem("exam-feedbacks");
localStorage.removeItem("exam-feedback-likes");
localStorage.removeItem("exam-api-migration-v2");

function setText(element, selector, value) {
  element.querySelector(selector).textContent = value == null ? "" : value;
}

function setLike(button, key, amount) {
  setText(button, ".like-btn__count", amount || 0);
  button.classList.toggle("like-btn--active", !!likedItems[key]);
}

function renderReply(reply, feedbackId) {
  const row = document.querySelector("#reply-template").content.firstElementChild.cloneNode(true);
  const id = reply.repliesId || reply.id;
  const name = reply.username || "user";
  const key = "reply-" + feedbackId + "-" + id;

  row.dataset.id = id;
  setText(row, ".avatar", name[0].toUpperCase());
  setText(row, ".reply__user", "@" + name);
  setText(row, ".reply__body", reply.body);
  setText(row, ".reply__time", reply.time);
  setLike(row.querySelector(".reply__like"), key, reply.isliked);
  return row;
}

function renderFeedback(feedback) {
  const card = document.querySelector("#feedback-template").content.firstElementChild.cloneNode(true);
  const name = feedback.username || "user";
  const key = "feedback-" + feedback.id;

  card.dataset.id = feedback.id;
  setText(card, ".avatar", name[0].toUpperCase());
  setText(card, ".item__user", "@" + name);
  setText(card, ".item__body", feedback.body);
  setText(card, ".item__time", feedback.time);
  setLike(card.querySelector(".item__like"), key, feedback.isliked);

  (feedback.replies || []).forEach(function (reply) {
    card.querySelector(".replies").append(renderReply(reply, feedback.id));
  });
  return card;
}

function render() {
  list.innerHTML = "";
  count.textContent = feedbacks.length;

  switch (feedbacks.length) {
    case 0:
      list.innerHTML = '<li class="empty">Hozircha fikr yo‘q.</li>';
      return;
    default:
      break;
  }

  feedbacks.forEach(function (feedback) {
    list.append(renderFeedback(feedback));
  });
}

async function loadFeedbacks() {
  const data = await getData("feedbacks");
  switch (data) {
    case null:
      alert("Fikrlarni yuklab bo‘lmadi. Internetni tekshiring.");
      return;
    default:
      feedbacks = Array.isArray(data) ? data : [];
      render();
  }
}

function openForm(feedback) {
  editingFeedback = feedback || null;
  form.reset();
  title.textContent = feedback ? "Fikrni tahrirlash" : "Yangi fikr qoldirish";
  submitButton.textContent = feedback ? "Saqlash" : "Yuborish";
  form.elements.username.value = feedback ? feedback.username || "" : "";
  form.elements.body.value = feedback ? feedback.body || "" : "";
  modal.classList.add("modal--open");
}

function closeForm() {
  modal.classList.remove("modal--open");
  editingFeedback = null;
  form.reset();
}

async function addReply(feedback, replyForm) {
  const username = replyForm.elements.username.value.trim();
  const body = replyForm.elements.body.value.trim();

  switch (!username || !body) {
    case true:
      return;
    default:
      break;
  }

  const saved = await postData("feedbacks/" + feedback.id + "/replies", {
    username,
    body,
    time: new Date().toLocaleDateString("uz-UZ"),
    isliked: 0
  });

  switch (Boolean(saved)) {
    case false:
      alert("Javob yuborilmadi. Internetni tekshiring.");
      return;
    default:
      await loadFeedbacks();
  }
}

async function toggleLike(button, feedback) {
  const replyRow = button.closest(".reply");
  const reply = replyRow
    ? (feedback.replies || []).find(function (item) {
        return String(item.repliesId || item.id) === replyRow.dataset.id;
      })
    : null;

  switch (Boolean(replyRow && !reply)) {
    case true:
      return;
    default:
      break;
  }

  const target = reply || feedback;
  const id = reply ? reply.repliesId || reply.id : feedback.id;
  const key = reply ? "reply-" + feedback.id + "-" + id : "feedback-" + id;

  switch (pendingLikes.has(key)) {
    case true:
      return;
    default:
      break;
  }

  const oldLiked = !!likedItems[key];
  const oldCount = Number(target.isliked) || 0;
  const newLiked = !oldLiked;
  const newCount = Math.max(0, oldCount + (newLiked ? 1 : -1));
  const endpoint = reply
    ? "feedbacks/" + feedback.id + "/replies/" + id
    : "feedbacks/" + id;

  target.isliked = newCount;
  likedItems[key] = newLiked;
  pendingLikes.add(key);
  setLike(button, key, newCount);

  const saved = await patchData(endpoint, { isliked: newCount });
  pendingLikes.delete(key);

  switch (Boolean(saved)) {
    case false:
      target.isliked = oldCount;
      switch (oldLiked) {
        case true:
          likedItems[key] = true;
          break;
        case false:
          delete likedItems[key];
          break;
      }
      setLike(button, key, oldCount);
      alert("Like saqlanmadi. Qaytadan urinib ko‘ring.");
      break;
    default:
      break;
  }
}

document.querySelector("#open-modal").addEventListener("click", function () {
  openForm();
});

document.querySelectorAll("[data-close]").forEach(function (button) {
  button.addEventListener("click", closeForm);
});

form.addEventListener("submit", async function (event) {
  event.preventDefault();
  const username = form.elements.username.value.trim();
  const body = form.elements.body.value.trim();

  switch (!username || !body) {
    case true:
      return;
    default:
      break;
  }

  const data = {
    username,
    body,
    time: editingFeedback ? editingFeedback.time : new Date().toLocaleDateString("uz-UZ"),
    isliked: editingFeedback ? editingFeedback.isliked || 0 : 0
  };
  submitButton.disabled = true;
  const saved = editingFeedback
    ? await patchData("feedbacks/" + editingFeedback.id, data)
    : await postData("feedbacks", data);
  submitButton.disabled = false;

  switch (Boolean(saved)) {
    case false:
      alert("Fikr saqlanmadi. Internetni tekshiring.");
      return;
    default:
      closeForm();
      await loadFeedbacks();
  }
});

list.addEventListener("submit", function (event) {
  switch (event.target.matches(".reply-form")) {
    case false:
      return;
    default:
      event.preventDefault();
  }

  const card = event.target.closest(".item");
  const feedback = feedbacks.find(function (item) {
    return String(item.id) === card.dataset.id;
  });

  switch (Boolean(feedback)) {
    case true:
      addReply(feedback, event.target);
      break;
    default:
      break;
  }
});

list.addEventListener("click", async function (event) {
  const button = event.target.closest("button");
  switch (Boolean(button)) {
    case false:
      return;
    default:
      break;
  }

  const card = button.closest(".item");
  const feedback = feedbacks.find(function (item) {
    return String(item.id) === card.dataset.id;
  });
  switch (Boolean(feedback)) {
    case false:
      return;
    default:
      break;
  }

  let deleted;
  switch (true) {
    case button.classList.contains("item__edit"):
      openForm(feedback);
      return;
    case button.classList.contains("like-btn"):
      await toggleLike(button, feedback);
      return;
    case button.classList.contains("item__delete"):
      deleted = await deleteData("feedbacks", feedback.id);
      break;
    case button.classList.contains("reply__delete"):
      const replyId = button.closest(".reply").dataset.id;
      deleted = await deleteData("feedbacks/" + feedback.id + "/replies", replyId);
      break;
    default:
      return;
  }

  switch (Boolean(deleted)) {
    case false:
      alert("O‘chirib bo‘lmadi. Qaytadan urinib ko‘ring.");
      return;
    default:
      await loadFeedbacks();
  }
});

loadFeedbacks();
