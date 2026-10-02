const hamburger = document.querySelector('.hamburger');
const menu = document.querySelector('.nav-list');
const dropdown = document.querySelector('.dropdown');
const dropdownButton = document.querySelector('.dropbtn');
const mobile = window.matchMedia('(max-width: 700px)');

function closeDropdown() {
    dropdown.classList.remove('open');
    dropdownButton.setAttribute('aria-expanded', 'false')
}

function closeMenu() {
    menu.classList.remove('mobile-menu');
    hamburger.setAttribute('aria-expanded', 'false');
    hamburger.setAttribute('aria-label', 'Open navigation menu');
    closeDropdown()
}

hamburger.addEventListener('click', () => {
    const open = menu.classList.toggle('mobile-menu');
    hamburger.setAttribute('aria-expanded', String(open));
    hamburger.setAttribute('aria-label', open ? 'Close navigation menu' : 'Open navigation menu');

    if (!open) closeDropdown()
});
dropdownButton.addEventListener('click', () => {
    const open = dropdown.classList.toggle('open');
    dropdownButton.setAttribute('aria-expanded', String(open))
});

menu.querySelectorAll('a').forEach(link => link.addEventListener('click', closeMenu));
document.addEventListener('click', event => { if (!event.target.closest('.navbar')) closeMenu() });
document.addEventListener('keydown', event => { if (event.key === 'Escape') { closeMenu(); hamburger.focus() } });
mobile.addEventListener('change', () => closeMenu());
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
const reveals = document.querySelectorAll('.reveal');

if (reduced.matches || !('IntersectionObserver' in window)) { 
    reveals.forEach(el => el.classList.add('visible')) 
} else { 
    const observer = new IntersectionObserver(entries => { entries.forEach(entry => { if (entry.isIntersecting) { entry.target.classList.add('visible');
    observer.unobserve(entry.target) } }) }, { threshold: .08 }); 
    reveals.forEach(el => observer.observe(el)) }
const flashButton = document.querySelector('.flash-trigger');

if (flashButton) { 
    const overlay = document.querySelector('.flash-overlay');
    const device = document.querySelector('.device'); 
    const status = document.querySelector('.status'); 
    flashButton.addEventListener('click', () => { 
        if (reduced.matches) { 
            status.textContent = 'Protocol activated.'; 
            return } 
            overlay.getAnimations().forEach(animation => animation.cancel()); 
            device.getAnimations().forEach(animation => animation.cancel()); 
            overlay.animate([{ opacity: 0 }, { opacity: .85, offset: .16 }, { opacity: 0 }], { duration: 850, easing: 'ease-out' }); 
            device.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.025)', offset: .3 }, { transform: 'scale(1)' }], { duration: 850, easing: 'cubic-bezier(.22,1,.36,1)' }); 
            status.textContent = 'Protocol activated.' }) 
        }

const securityZone =
    document.querySelector('.security-zone');

const classifiedInfo =
    document.querySelector('.classified-information');

const aboutBlocks =
    document.querySelectorAll('.about-block');

const securityWarning =
    document.querySelector('.security-warning');

const redactionDefense =
    document.querySelector('.redaction-defense');

const redactionWord =
    document.querySelector('.redaction-word');

const redactionNoise =
    document.querySelector('.redaction-noise');

let securityTicking = false;


/* clamp number between 0 and 1 */
function clamp(value, min = 0, max = 1) {
    return Math.min(
        Math.max(value, min),
        max
    );
}

/* convert one range into 0 → 1 */
function progressBetween(
    progress,
    start,
    end
) {

    return clamp(
        (progress - start) /
        (end - start)
    );
}

function updateSecurityScene() {
    if (
        !securityZone ||
        !classifiedInfo ||
        !securityWarning ||
        !redactionDefense ||
        !redactionWord ||
        !redactionNoise
    ) {
        console.warn(
            'Security scene missing element:',
            {
                securityZone,
                classifiedInfo,
                securityWarning,
                redactionDefense,
                redactionWord,
                redactionNoise
            }
        );
        return;
    }
    const rect =
        securityZone.getBoundingClientRect();

    const scrollableDistance =
        securityZone.offsetHeight -
        window.innerHeight;
    /*
       0 = entered section
       1 = leaving section
    */

    const progress = clamp(
        -rect.top /
        scrollableDistance
    );

    const depthMovement =
        progress * 180;


    if (!reduced.matches) {

        classifiedInfo.style.transform =
            `translate3d(
                0,
                ${depthMovement * -0.3}px,
                ${progress * -180}px
            )
            scale(${1 - progress * 0.06})`;


        aboutBlocks.forEach(
            (block, index) => {

                const speed =
                    35 + (index * 30);

                block.style.transform =
                    `translate3d(
                        ${progress * speed}px,
                        ${progress * index * -18}px,
                        ${index * 25}px
                    )`;
            }
        );
    }

    // warning appears
    const warningProgress =
        progressBetween(
            progress,
            .10,
            .28
        );

    securityWarning.style.opacity =
        warningProgress;

    if (!reduced.matches) {

        securityWarning.style.transform =
            `translate3d(
                -50%,
                ${-30 + warningProgress * 30}px,
                100px
            )`;
    }

    // information starts malfunctioning
    const danger =
        progressBetween(
            progress,
            .30,
            .62
        );


    classifiedInfo.style.filter =
        `blur(${danger * 1.5}px)`;


    classifiedInfo.style.opacity =
        1 - danger * .18;

    const defense =
        progressBetween(
            progress,
            .68,
            .88
        );

    securityWarning.style.opacity =
        warningProgress * (1 - defense);

    console.log(
        `progress: ${progress.toFixed(2)}
             defense: ${defense.toFixed(2)}`
    );

    if (defense > 0) {

        securityZone.classList.add(
            'is-defending'
        );

    } else {

        securityZone.classList.remove(
            'is-defending'
        );
    }

    /*
       -110% → 0%

       makes the giant panel slam over
    */

    const easedDefense =
        defense * defense * (3 - 2 * defense);

    const defenseY =
        -110 +
        easedDefense * 110;


    redactionDefense.style.opacity =
        defense;


    if (!reduced.matches) {

        redactionDefense.style.transform =
            `translate3d(
            0,
            ${defenseY}%,
            0
            )`;
    }

    const impact =
        progressBetween(
            progress,
            .76,
            .90
        );


    if (!reduced.matches) {


        const scale =
            1.18 -
            impact * .18;


        redactionWord.style.transform =
            `scale(${scale})`;


        /*
           bg moves opposite
        */

        redactionNoise.style.transform =
            `rotate(-4deg)
             translate3d(
                ${-10 + progress * 12}%,
                ${progress * -70}px,
                -50px
             )`;
    }

    if (progress > .88) {

        redactionDefense.style.opacity = 1;

        if (!reduced.matches) {

            redactionDefense.style.transform =
                `translate3d(
                    0,
                    0,
                    0
                )`;

            redactionWord.style.transform =
                'scale(1)';
        }
    }


    securityTicking = false;
}

function requestSecurityUpdate() {



    if (!securityTicking) {

        requestAnimationFrame(
            updateSecurityScene
        );

        securityTicking = true;
    }
}


window.addEventListener(
    'scroll',
    requestSecurityUpdate,
    { passive: true }
);


window.addEventListener(
    'resize',
    requestSecurityUpdate
);


updateSecurityScene();