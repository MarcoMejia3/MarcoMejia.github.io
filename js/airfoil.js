// SI units for fluid calculations. Geometry is normalized by chord.
const rho = 1.225;
const mu = 1.81e-5;

function sectionArea({upper, lower}) {
    const points = upper.concat(lower.slice().reverse());
    let twiceArea = 0;
    points.forEach((a,i) => {
        const b = points[(i+1) % points.length];
        twiceArea += a.x*b.y - b.x*a.y;
    });
    return Math.abs(twiceArea) / 2;
}

// NACA CAMBER LINE

function camberLine(x,s) {

    if (s.m === 0) return 0;

    return x < s.p
        ? s.m / s.p**2 * (2*s.p*x-x*x)
        : s.m / (1-s.p)**2 *
            (1-2*s.p+2*s.p*x-x*x);
}

function camberSlope(x,s) {

    if (s.m === 0) return 0;

    return x < s.p
        ? 2*s.m/s.p**2*(s.p-x)
        : 2*s.m/(1-s.p)**2*(s.p-x);
}

// GENERATE AIRFOIL GEOMETRY

function generateGeometry(s) {

    const upper = [];
    const lower = [];
    const mean = [];

    for (let i=0;i<=160;i++) {

        const x =
            (1-Math.cos(Math.PI*i/160))/2;

        const yt = 5*s.t*(
            0.2969*Math.sqrt(x)
            -0.1260*x
            -0.3516*x**2
            +0.2843*x**3
            -0.1036*x**4
        );

        const yc = camberLine(x,s);

        const theta = Math.atan(camberSlope(x,s));

        upper.push({
            x: x-yt*Math.sin(theta),
            y: yc+yt*Math.cos(theta)
        });

        lower.push({
            x: x+yt*Math.sin(theta),
            y: yc-yt*Math.cos(theta)
        });

        mean.push({x,y:yc});
    }

    return {upper,lower,mean};
}

// THIN-AIRFOIL ZERO-LIFT ANGLE

function zeroLiftAngle(s) {

    const n = 600;

    let integral = 0;

    for (let i=0;i<n;i++) {

        const theta = (i+0.5)*Math.PI/n;

        const x = (1-Math.cos(theta))/2;

        integral += camberSlope(x,s) *
            (1-Math.cos(theta))/n;
    }

    return integral;
}

// APPROXIMATE AERODYNAMIC MODEL

function coefficients(angle,s) {

    const alpha0 = s.alpha0;

    const effective = angle*Math.PI/180-alpha0;

    const effectiveDegrees = effective*180/Math.PI;

    const excess = Math.max(
        0,Math.abs(effectiveDegrees)-14
    );

    const cl = 2*Math.PI*effective *
        Math.exp(-((excess/10)**2));

    const cd = 0.012 +
        0.015*cl*cl +
        0.0008*excess*excess;

    return {
        cl,
        cd,
        effectiveDegrees,
        stalled: excess > 0
    };
}

function calculate(s) {

    const polar = coefficients(s.alpha,s);

    const q = 0.5*rho*s.speed*s.speed;

    const re = rho*s.speed*s.c/mu;

    return {
        ...polar,
        q,
        re,
        lift: q*s.c*polar.cl,
        drag: q*s.c*polar.cd,
        ratio: polar.cl/polar.cd
    };
}
