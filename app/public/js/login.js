const form = document.getElementById("login-form");
const message = document.getElementById("login-message");

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  message.textContent = "";

  const body = {
    username: document.getElementById("username").value,
    password: document.getElementById("password").value
  };

  try {
    const response = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });
    const result = await response.json();

    if (!response.ok) {
      message.textContent = result.error || "Login failed";
      return;
    }
    window.location.assign("/dashboard.html");
  } catch (error) {
    message.textContent = "Cannot contact the MediCare server";
  }
});
