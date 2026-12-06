const initSignup = () => {
    header(); // load site header

    let form = document.getElementById("signupForm");
    let message = document.getElementById("signupMessage");

    form.addEventListener("submit", (event) => {
        event.preventDefault();

        let password = form.elements["password"];
        let confirm = form.elements["confirm"];
        // Custom validity makes the mismatch show Bootstrap's invalid state
        confirm.setCustomValidity(password.value === confirm.value ? "" : "Passwords must match");

        if (!form.checkValidity()) {
            form.classList.add("was-validated");
            return;
        }

        // No backend yet: nothing is stored or sent, so the password is discarded
        form.reset();
        form.classList.remove("was-validated");
        message.textContent = "Thanks! Accounts open when RoverLog launches in January 2027. Nothing was saved.";
        message.className = "mt-3 alert alert-success";
    });

    // Clear the mismatch error as soon as the user edits either password field
    form.addEventListener("input", () => form.elements["confirm"].setCustomValidity(""));
}

window.addEventListener("load", initSignup);
