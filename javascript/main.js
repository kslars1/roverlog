

const init = () => {

    const previewRedirect = getStaticPreviewRedirect(window.location);
    if (previewRedirect) {
        window.location.replace(previewRedirect);
        return;
    }

    const host = window.location.hostname;
    if (host && !["localhost", "127.0.0.1", "[::1]"].includes(host)) {
        document.getElementById("localAppHint").hidden = false;
    }

    header(); // load site header

    document.getElementById("viewGarage").addEventListener("click", viewGarage);

    let newCar = document.getElementById("addCar");
    newCar.addEventListener("click", addCar);


    // Deep links from the homepage: app.html#garage opens the garage; anything else opens the Add Car form
    if (window.location.hash === "#garage") {
        viewGarage();
    } else {
        addCar();
    }

}

window.onload = init;



/*
class Job {
    constructor(jobName, date) {
        this.jobName = jobName;
        this.date = date
    }

    recentWork = () => {
        console.log(`${this.jobName} ${this.date}`);
}


}   
*/  

/* Event listener for form submission */




/* Form Intake Handler */




