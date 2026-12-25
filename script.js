// Automatically update the copyright year

const year = document.getElementById("year");

year.textContent = new Date().getFullYear();


// Highlight the current navigation section

const sections = document.querySelectorAll(
    "main section[id]"
);

const navigationLinks = document.querySelectorAll(
    ".nav-links a"
);

function updateNavigation() {

    let currentSection = "";

    const headerHeight =
        document.querySelector("header").offsetHeight;

    sections.forEach((section) => {

        const position =
            section.getBoundingClientRect().top;

        if (position <= headerHeight + 100) {

            currentSection = section.id;

        }

    });

    // Highlight Contact when reaching the page bottom

    if (
        window.innerHeight + window.scrollY >=
        document.documentElement.scrollHeight - 5
    ) {

        currentSection = "contact";

    }

    navigationLinks.forEach((link) => {

        const target = link.getAttribute("href");

        const isActive =
            target === "#" + currentSection;

        link.classList.toggle("active", isActive);

        if (isActive) {

            link.setAttribute(
                "aria-current",
                "location"
            );

        } else {

            link.removeAttribute("aria-current");

        }

    });

}

window.addEventListener(
    "scroll",
    updateNavigation,
    { passive: true }
);

window.addEventListener(
    "resize",
    updateNavigation
);

updateNavigation();