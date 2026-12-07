// "Notify me at launch" popup: appears after a visitor clicks any button on the page.
// Emails are delivered to myroverlog@gmail.com through Web3Forms, because a static site has
// no server of its own to send mail. The access key is public by design and is tied to that inbox.
const WEB3FORMS_KEY = "0386f8ad-35fa-4926-bcf7-b008ab97d701";
const NOTIFY_ENDPOINT = "https://api.web3forms.com/submit";

const POPUP_SUBSCRIBED = "rlSubscribed";   // localStorage: never show again
const POPUP_DISMISSED = "rlPopupDismissed"; // sessionStorage: not again this visit
const POPUP_PENDING = "rlPopupPending";     // sessionStorage: show on the next page

const popupHTML = `
<div class="modal fade" id="signupModal" tabindex="-1" aria-labelledby="signupModalTitle" aria-hidden="true">
    <div class="modal-dialog modal-dialog-centered">
        <div class="modal-content rl-modal">
            <div class="modal-header border-0 pb-0">
                <span class="construction-badge">Launching January 2027</span>
                <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal" aria-label="Close"></button>
            </div>
            <div class="modal-body">
                <h2 class="h3" id="signupModalTitle">Be the first to know</h2>
                <p>Sign up to be the first to know when RoverLog launches.</p>
                <form id="popupForm" novalidate>
                    <label for="popupEmail" class="form-label">Email</label>
                    <input type="email" id="popupEmail" name="email" class="form-control" autocomplete="email" placeholder="you@example.com" required>
                    <div class="invalid-feedback">Please enter a valid email address.</div>
                    <input type="checkbox" name="botcheck" class="d-none" tabindex="-1" autocomplete="off" aria-hidden="true">
                    <button type="submit" class="btn btn-rover w-100 mt-3">Notify Me</button>
                </form>
                <div id="popupMessage" class="mt-3" role="status"></div>
            </div>
        </div>
    </div>
</div>`;

const showSignupPopup = () => {
    if (localStorage.getItem(POPUP_SUBSCRIBED) || sessionStorage.getItem(POPUP_DISMISSED)) return;
    sessionStorage.removeItem(POPUP_PENDING);
    bootstrap.Modal.getOrCreateInstance(document.getElementById("signupModal")).show();
}

const submitPopupEmail = async (event) => {
    event.preventDefault();
    let form = event.target;
    let message = document.getElementById("popupMessage");

    if (!form.checkValidity()) {
        form.classList.add("was-validated");
        return;
    }
    if (form.elements["botcheck"].checked) return; // bots fill the hidden field

    let submit = form.querySelector("button[type=submit]");
    submit.disabled = true;

    try {
        let response = await fetch(NOTIFY_ENDPOINT, {
            method: "POST",
            headers: { "Content-Type": "application/json", "Accept": "application/json" },
            body: JSON.stringify({
                access_key: WEB3FORMS_KEY,
                subject: "RoverLog launch signup",
                from_name: "RoverLog website",
                email: form.elements["email"].value.trim()
            })
        });
        let result = await response.json();
        if (!response.ok || !result.success) throw new Error(result.message || `HTTP ${response.status}`);

        localStorage.setItem(POPUP_SUBSCRIBED, "1");
        form.classList.add("d-none");
        message.textContent = "Thanks! We'll email you when RoverLog launches.";
        message.className = "mt-3 alert alert-success";
        setTimeout(() => bootstrap.Modal.getInstance(document.getElementById("signupModal"))?.hide(), 2500);
    } catch (error) {
        submit.disabled = false;
        message.textContent = "Sorry, something went wrong. Please try again.";
        message.className = "mt-3 alert alert-danger";
    }
}

const initPopup = () => {
    document.body.insertAdjacentHTML("beforeend", popupHTML);
    let modalEl = document.getElementById("signupModal");

    document.getElementById("popupForm").addEventListener("submit", submitPopupEmail);
    modalEl.addEventListener("hidden.bs.modal", () => sessionStorage.setItem(POPUP_DISMISSED, "1"));

    // A click on a link that leaves the page would unload the popup, so show it on the next page
    document.addEventListener("click", (event) => {
        let target = event.target.closest("button, .btn");
        if (!target || target.closest(".modal") || target.closest(".navbar-toggler")) return;
        if (localStorage.getItem(POPUP_SUBSCRIBED) || sessionStorage.getItem(POPUP_DISMISSED)) return;

        let href = target.tagName === "A" ? target.getAttribute("href") : null;
        let leavesPage = href && !href.startsWith("#") && new URL(href, location.href).pathname !== location.pathname;
        if (leavesPage) {
            sessionStorage.setItem(POPUP_PENDING, "1");
        } else {
            showSignupPopup();
        }
    });

    if (sessionStorage.getItem(POPUP_PENDING)) showSignupPopup();
}

window.addEventListener("load", initPopup);
