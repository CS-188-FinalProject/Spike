/* 
    Claude was used to generate the helper methods and many of the details of the init functions. This was primarily because we were unfamiliar with javascript,
    so we were able to learn the language this way and be effient in completing our work. The organization was made from us. 
*/

const USERNAME_PATTERN = /^[a-zA-Z0-9]{1,20}$/;
const PASSWORD_PATTERN = /^[\x21-\x7E]{8,}$/;

function setValid(input) {
	input.classList.remove("is-invalid");
	input.classList.add("is-valid");
}

function setError(input, message) {
	input.classList.add("is-invalid");
	input.classList.remove("is-valid");
	const feedback = input.parentElement.querySelector(".invalid-feedback");
	if (feedback) {
		feedback.textContent = message;
	}
}

function validatePassword(id) {
	const password = document.getElementById(id);
	if (!PASSWORD_PATTERN.test(password.value)) {
		setError(password, "Password must be at least 8 characters with no spaces.");
		return false;
	}
	setValid(password);
	return true;
}

function validateUsername(id) {
	const username = document.getElementById(id);
	if (!USERNAME_PATTERN.test(username.value)) {
		setError(username, "Username must be alphanumeric and at most 20 characters.");
		return false;
	}
	setValid(username);
	return true;
}

function validateDisplayName(id) {
	const displayName = document.getElementById(id);
	if (displayName.value.trim() === "") {
		setError(displayName, "Display name cannot be empty.");
		return false;
	}
	setValid(displayName);
	return true;
}

function hideModal(id) {
	const modal = bootstrap.Modal.getInstance(document.getElementById(id));
	modal?.hide();
}

async function postJson(url, data) {
	try {
		const response = await fetch(url, {
			method: "POST", 
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify(data),
		});
		const result = await response.json();
		return { response, result };
	} catch {
		return null;
	}
}

async function submitRegisterForm(event) {
	event.preventDefault();

	let isValid = validatePassword("registerPassword");
	isValid = validateUsername("registerUsername") && isValid;
	isValid = validateDisplayName("registerDisplayName") && isValid;
	if (!isValid) {
		return;
	}

	const formData = {
		username: document.getElementById("registerUsername").value,
		password: document.getElementById("registerPassword").value,
		displayName: document.getElementById("registerDisplayName").value,
	};

	const reply = await postJson("/register", formData);
	if (reply === null) {
		alert("Could not reach the server. Please try again.");
		return;
	}

	if (!reply.response.ok) {
		alert("Registration failed: " + reply.result.message);
		return;
	}

	alert("Registration successful! Welcome, " + reply.result.displayName);
	hideModal("registerModal");
}

async function submitLoginForm(event) {

	event.preventDefault();

	let isValid = validatePassword("loginPassword");
	isValid = validateUsername("loginUsername") && isValid;
	if (!isValid) {
		return;
	}

	const formData = {
		username: document.getElementById("loginUsername").value,
		password: document.getElementById("loginPassword").value
	}

	const reply = await postJson("/login", formData);
	if (reply === null) {
		alert("Could not reach the server. Please try again.");
		return;
	}

	if (!reply.response.ok) {
		alert("Login failed: " + reply.result.message);
		return;
	}

	if (!reply.response.ok) {
		alert("Login failed: " + reply.result.message);
		return;
	}

	hideModal("loginModal");
	window.location.href = "/profile"; 
}

async function logout() {
	const reply = await postJson("/logout", {});
	if (reply == null || !reply.response.ok) {
		alert("Logout failed. Please try again.");
		return;
	}
	window.location.href ="/";
}

function clearValidation(event) {
	event.target.classList.remove("is-invalid", "is-valid");
}

function resetModalForms(event) {
	for (const form of event.target.querySelectorAll("form")) {
		form.reset();
		for (const input of form.querySelectorAll(".is-valid, .is-invalid")) {
			input.classList.remove("is-valid", "is-invalid");
		}
	}
}

async function loadCurrentUser() {
	const isProfilePage = window.location.pathname.includes("profile");

	try {
		const response = await fetch("/me");

		if (!response.ok) {
			if (isProfilePage) {
				alert('You Must be logged in to view your profile.')
				window.location.href = "/";
			}
			return;
		}

		const user = await response.json();

		const firstChar = user.username ? user.username[0].toUpperCase() : "?";
		document.querySelectorAll(".avatar").forEach(el => {
			el.textContent = firstChar;
		});

		const welcomeEl = document.getElementById("welcomeHeading");
		if (welcomeEl) {
			welcomeEl.textContent = `Good morning, ${user.displayName}`;
		}

		const nameEl = document.getElementById("profileDisplayName");
		const usernameEl = document.getElementById("profileUsername");
		if (nameEl) nameEl.textContent = user.displayName;
		if (usernameEl) usernameEl.textContent = `@${user.username}`;
	} catch {
		if (isProfilePage) {
			alert("Could not load profile.");
		}
	}
}

function attachEventListeners() {
	document.getElementById("registerForm")?.addEventListener("submit", submitRegisterForm);
	document.getElementById("loginForm")?.addEventListener("submit", submitLoginForm);
	document.getElementById("logoutButton")?.addEventListener("click", logout);
	document.getElementById("logoutAllButton")?.addEventListener("click", logoutall);

	for (const input of document.querySelectorAll("input")) {
		input.addEventListener("input", clearValidation);
	}

	for (const modal of document.querySelectorAll(".modal")) {
		modal.addEventListener("hidden.bs.modal", resetModalForms);
	}
}

function onReady(callback) {
	if (document.readyState === "loading") {
		document.addEventListener("DOMContentLoaded", callback);
	} else {
		callback();
	}
}

onReady(() => {
	attachEventListeners();
	loadCurrentUser();
})