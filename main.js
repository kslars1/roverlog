

const init = () => {

    header(); // load site header

    document.getElementById("viewGarage").addEventListener("click", viewGarage);

    let newCar = document.getElementById("addCar");
    newCar.addEventListener("click", addCar);

    document.getElementById("viewLogs").addEventListener("click", viewLogs);

    garage.print()

    // Deep links from the homepage: app.html#garage and app.html#add-car open those views
    if (window.location.hash === "#garage") {
        viewGarage();
    } else if (window.location.hash === "#add-car") {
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




