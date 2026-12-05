

const init = () => {

    header(); // load site header

    document.getElementById("viewGarage").addEventListener("click", viewGarage);

    let newCar = document.getElementById("addCar");
    newCar.addEventListener("click", addCar);

    document.getElementById("viewLogs").addEventListener("click", viewLogs);

    garage.print()

    // Deep link from the homepage: app.html#garage opens the garage view
    if (window.location.hash === "#garage") {
        viewGarage();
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




