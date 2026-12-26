const $ = id => document.getElementById(id);

const fields = [
    "alpha",
    "speed",
    "camber",
    "position",
    "thickness",
    "chord"
];

const defaults = {
    alpha: 5,
    speed: 30,
    camber: 2,
    position: 40,
    thickness: 12,
    chord: 200
};

let state = {};
let geometry = {};
let result = {};

let moving = !matchMedia(
    "(prefers-reduced-motion: reduce)"
).matches;

let time = 0;

// READ INPUT PARAMETERS

function readState() {

    const s = {};

    fields.forEach(name => {
        s[name] = Number($(name).value);
    });

    s.m = s.camber / 100;
    s.p = s.position / 100;
    s.t = s.thickness / 100;
    s.c = s.chord / 1000;

    s.code =
        String(s.camber) +
        String(s.camber === 0 ? 0 : s.position / 10) +
        String(s.thickness).padStart(2,"0");

    return s;
}

// UPDATE DASHBOARD

function update() {

    state = readState();

    state.alpha0 = zeroLiftAngle(state);

    geometry = generateGeometry(state);

    result = calculate(state);

    const valid = $("span").validity.valid && $("age").validity.valid;
    result.volume = sectionArea(geometry) * state.chord ** 2 * Number($("span").value) / 1000;
    result.mass = result.volume * Number($("material").value) / 1000;
    $("solid").textContent = valid
        ? result.volume.toFixed(1) + " cm³ · " + result.mass.toFixed(1) + " g"
        : "Enter a span of 1–10,000 mm and a nonnegative age.";
    $("export-results").disabled = !valid;

    $("alpha-out").textContent = state.alpha+"°";
    $("speed-out").textContent = state.speed+" m/s";
    $("camber-out").textContent = state.camber+"%";
    $("position-out").textContent = state.position+"%";
    $("thickness-out").textContent = state.thickness+"%";
    $("chord-out").textContent = state.chord+" mm";

    $("position").disabled = state.camber === 0;

    $("airfoil-label").textContent =
        "NACA "+state.code;

    $("cl").textContent = result.cl.toFixed(3);
    $("cd").textContent = result.cd.toFixed(4);

    $("re").textContent =
        Math.round(result.re).toLocaleString("en-US");

    $("q").textContent = result.q.toFixed(1)+" Pa";

    $("lift").textContent =
        result.lift.toFixed(2)+" N/m";

    $("drag").textContent =
        result.drag.toFixed(2)+" N/m";

    $("ratio").textContent =
        result.ratio.toFixed(2);

    $("zero-lift").textContent =
        (state.alpha0*180/Math.PI).toFixed(2)+"°";

    $("regime").textContent =
        result.stalled ? "Post-stall*" : "Attached*";

    $("warning").hidden = !result.stalled;

    drawFlow();
    drawGraph("lift-graph","cl");
    drawGraph("drag-graph","cd");
}

// CANVAS RESOLUTION

function canvasContext(id) {

    const canvas = $(id);

    const w = canvas.clientWidth;
    const h = canvas.clientHeight;

    const dpr = Math.min(devicePixelRatio,2);

    const pixelWidth = Math.round(w*dpr);
    const pixelHeight = Math.round(h*dpr);

    if (canvas.width !== pixelWidth ||
        canvas.height !== pixelHeight) {

        canvas.width = pixelWidth;
        canvas.height = pixelHeight;
    }

    const ctx = canvas.getContext("2d");

    ctx.setTransform(dpr,0,0,dpr,0,0);

    return {ctx,w,h};
}

// DECORATIVE FLOW VISUALIZATION

function drawFlow() {

    const {ctx,w,h} = canvasContext("flow");

    if (!w || !h || !geometry.upper) return;

    ctx.fillStyle = "#131415";
    ctx.fillRect(0,0,w,h);

    // ENGINEERING GRID

    ctx.strokeStyle = "#ffffff0b";
    ctx.lineWidth = 1;

    for (let x=0;x<w;x+=25) {
        ctx.beginPath();
        ctx.moveTo(x,0);
        ctx.lineTo(x,h);
        ctx.stroke();
    }

    for (let y=0;y<h;y+=25) {
        ctx.beginPath();
        ctx.moveTo(0,y);
        ctx.lineTo(w,y);
        ctx.stroke();
    }

    const cx = w*0.5;
    const cy = h*0.5;

    const scale = Math.min(w*0.52,h*0.9);

    const angle = state.alpha*Math.PI/180;

    function transform(point) {

        const x = (point.x-0.5)*scale;
        const y = -point.y*scale;

        return {
            x:cx+x*Math.cos(angle)-y*Math.sin(angle),
            y:cy+x*Math.sin(angle)+y*Math.cos(angle)
        };
    }

    // ILLUSTRATIVE STREAMLINES

    function flowY(x,offset) {

        const normalized = (x-cx)/scale;

        const envelope =
            Math.exp(-normalized*normalized*4);

        const direction = offset < 0 ? -1 : 1;

        const thicknessEffect =
            scale*state.t*0.65;

        const angleEffect =
            state.alpha*scale/180;

        return cy+offset+
            direction*envelope*thicknessEffect+
            envelope*angleEffect*0.7+
            Math.max(0,normalized)*angleEffect*0.5;
    }

    for (let i=-8;i<=8;i++) {

        if (i===0) continue;

        const offset = i*h/19;

        ctx.beginPath();

        ctx.strokeStyle = "#c6a47760";
        ctx.lineWidth = 1;

        for (let x=0;x<=w;x+=4) {

            const y = flowY(x,offset);

            if (x===0) ctx.moveTo(x,y);
            else ctx.lineTo(x,y);
        }

        ctx.stroke();

        for (let j=0;j<6;j++) {

            const x = (
                j*w/6+
                time*state.speed*2+
                i*17
            )%w;

            const y = flowY(x,offset);

            ctx.beginPath();
            ctx.fillStyle = "#e0c49d";
            ctx.arc(x,y,1.7,0,Math.PI*2);
            ctx.fill();
        }
    }

    // AIRFOIL PROFILE

    const outline = [
        ...geometry.upper,
        ...geometry.lower.slice().reverse()
    ];

    ctx.beginPath();

    outline.forEach((point,i) => {

        const p = transform(point);

        if (i===0) ctx.moveTo(p.x,p.y);
        else ctx.lineTo(p.x,p.y);
    });

    ctx.closePath();

    const gradient = ctx.createLinearGradient(
        0,cy-40,0,cy+40
    );

    gradient.addColorStop(0,"#f3efe7");
    gradient.addColorStop(0.5,"#bfc3c7");
    gradient.addColorStop(1,"#62666a");

    ctx.fillStyle = gradient;
    ctx.fill();

    ctx.strokeStyle = "#e0c49d";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // CAMBER LINE

    ctx.beginPath();
    ctx.setLineDash([5,4]);

    geometry.mean.forEach((point,i) => {

        const p = transform(point);

        if (i===0) ctx.moveTo(p.x,p.y);
        else ctx.lineTo(p.x,p.y);
    });

    ctx.strokeStyle = "#665039";
    ctx.lineWidth = 1;
    ctx.stroke();

    // CHORD LINE

    const leading = transform({x:0,y:0});
    const trailing = transform({x:1,y:0});

    ctx.beginPath();
    ctx.moveTo(leading.x,leading.y);
    ctx.lineTo(trailing.x,trailing.y);
    ctx.strokeStyle = "#333333";
    ctx.stroke();

    ctx.setLineDash([]);

    // LABELS

    ctx.font = "12px Consolas,monospace";
    ctx.fillStyle = "#c6a477";

    ctx.fillText("NACA "+state.code,16,24);

    ctx.fillStyle = "#bfc3c7";

    ctx.fillText(
        "V = "+state.speed+" m/s",
        16,44
    );

    ctx.fillText(
        "α = "+state.alpha+"°",
        16,64
    );

    ctx.fillText(
        "ILLUSTRATIVE FLOW",
        16,h-18
    );

    // FORCE INDICATORS

    const liftLength = Math.max(
        -h*0.22,
        Math.min(h*0.22,result.cl*35)
    );

    const dragLength = Math.min(
        w*0.12,result.cd*400
    );

    arrow(cx,cy,cx,cy-liftLength,"#c6a477");
    arrow(cx,cy,cx+dragLength,cy,"#a6a5a1");

    function arrow(x1,y1,x2,y2,color) {

        if (Math.hypot(x2-x1,y2-y1)<3) return;

        const a = Math.atan2(y2-y1,x2-x1);

        ctx.strokeStyle = color;
        ctx.lineWidth = 2;

        ctx.beginPath();
        ctx.moveTo(x1,y1);
        ctx.lineTo(x2,y2);
        ctx.lineTo(
            x2-8*Math.cos(a-0.5),
            y2-8*Math.sin(a-0.5)
        );

        ctx.moveTo(x2,y2);
        ctx.lineTo(
            x2-8*Math.cos(a+0.5),
            y2-8*Math.sin(a+0.5)
        );

        ctx.stroke();
    }
}

// PERFORMANCE GRAPHS

function drawGraph(id,key) {

    const {ctx,w,h} = canvasContext(id);

    if (!w || !h) return;

    ctx.fillStyle = "#131415";
    ctx.fillRect(0,0,w,h);

    const margin = {
        left:48,
        right:18,
        top:25,
        bottom:40
    };

    const plotW = w-margin.left-margin.right;
    const plotH = h-margin.top-margin.bottom;

    const values = [];

    for (let a=-25;a<=25;a+=0.25) {
        values.push({
            angle:a,
            value:coefficients(a,state)[key]
        });
    }

    let min = key==="cl" ? -2.5 : 0;
    let max = key==="cl" ? 2.5 : 0.1;

    values.forEach(point => {
        min = Math.min(min,point.value);
        max = Math.max(max,point.value);
    });

    const x = a =>
        margin.left+(a+25)/50*plotW;

    const y = v =>
        margin.top+(max-v)/(max-min)*plotH;

    ctx.font = "10px Consolas,monospace";

    // HORIZONTAL GRID

    for (let i=0;i<=5;i++) {

        const value = min+(max-min)*i/5;

        ctx.strokeStyle = "#ffffff16";

        ctx.beginPath();
        ctx.moveTo(margin.left,y(value));
        ctx.lineTo(w-margin.right,y(value));
        ctx.stroke();

        ctx.fillStyle = "#a6a5a1";
        ctx.textAlign = "right";

        ctx.fillText(
            value.toFixed(key==="cl"?1:2),
            margin.left-7,y(value)+3
        );
    }

    // ANGLE AXIS

    for (let a=-20;a<=20;a+=10) {

        ctx.strokeStyle = "#ffffff0d";

        ctx.beginPath();
        ctx.moveTo(x(a),margin.top);
        ctx.lineTo(x(a),h-margin.bottom);
        ctx.stroke();

        ctx.fillStyle = "#a6a5a1";
        ctx.textAlign = "center";

        ctx.fillText(a+"°",x(a),h-23);
    }

    // CURVE

    ctx.beginPath();

    values.forEach((point,i) => {

        if (i===0) {
            ctx.moveTo(x(point.angle),y(point.value));
        } else {
            ctx.lineTo(x(point.angle),y(point.value));
        }
    });

    ctx.strokeStyle = "#c6a477";
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // CURRENT OPERATING POINT

    ctx.setLineDash([4,4]);

    ctx.beginPath();
    ctx.moveTo(x(state.alpha),margin.top);
    ctx.lineTo(x(state.alpha),h-margin.bottom);
    ctx.strokeStyle = "#bfc3c7";
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.setLineDash([]);

    ctx.beginPath();

    ctx.arc(
        x(state.alpha),
        y(result[key]),
        5,0,Math.PI*2
    );

    ctx.fillStyle = "#f3efe7";
    ctx.fill();

    ctx.fillStyle = "#c6a477";
    ctx.textAlign = "left";

    ctx.fillText(
        key==="cl"?"CL":"CD",
        margin.left,15
    );

    ctx.textAlign = "center";

    ctx.fillText(
        "Angle of attack",
        margin.left+plotW/2,h-6
    );
}

// CSV EXPORTS

function downloadCSV(filename,rows) {

    const csv = rows.map(row => row.join(",")).join("\n");

    const blob = new Blob([csv],{
        type:"text/csv;charset=utf-8"
    });

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");

    link.href = url;
    link.download = filename;

    document.body.append(link);
    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(url),1000);
}

$("export-geometry").addEventListener("click",() => {

    const rows = [
        ["surface","x_over_c","y_over_c","x_mm","y_mm"]
    ];

    const surfaces = [
        ["upper",geometry.upper],
        ["lower",geometry.lower]
    ];

    surfaces.forEach(([name,points]) => {

        points.forEach(point => {

            rows.push([
                name,
                point.x.toFixed(8),
                point.y.toFixed(8),
                (point.x*state.chord).toFixed(5),
                (point.y*state.chord).toFixed(5)
            ]);
        });
    });

    downloadCSV(
        "NACA-"+state.code+"-geometry.csv",
        rows
    );
});

$("export-results").addEventListener("click",() => {

    downloadCSV(
        "AeroLab-NACA-"+state.code+"-results.csv",
        [
            ["Parameter","Value","Unit"],
            ["Airfoil",state.code,""],
            ["Angle of attack",state.alpha,"deg"],
            ["Airspeed",state.speed,"m/s"],
            ["Chord",state.chord,"mm"],
            ["Span",$("span").value,"mm"],
            ["Material",$("material").selectedOptions[0].textContent.split(" · ")[0],""],
            ["Density",$("material").value,"kg/m3"],
            ["Age",$("age").value,"years"],
            ["Condition",$("condition").value,""],
            ["Solid volume",result.volume,"cm3"],
            ["Solid mass",result.mass,"g"],
            ["Air density",rho,"kg/m3"],
            ["Dynamic viscosity",mu,"Pa s"],
            ["Reynolds number",result.re,""],
            ["Dynamic pressure",result.q,"Pa"],
            ["Estimated CL",result.cl,""],
            ["Estimated CD",result.cd,""],
            ["Estimated lift per span",result.lift,"N/m"],
            ["Estimated drag per span",result.drag,"N/m"],
            ["Model","Educational approximation","Not validated"]
        ]
    );
});

// INPUT EVENTS
for (const id of ["span","material","age","condition"]) {
    $(id).addEventListener("input",update);
}

fields.forEach(name => {

    $(name).addEventListener("input",() => {

        if (["camber","position","thickness"].includes(name)) {
            $("preset").value = "custom";
        }

        update();
    });
});

$("preset").addEventListener("change",() => {

    const code = $("preset").value;

    if (code==="custom") return;

    $("camber").value = Number(code[0]);

    $("position").value =
        Number(code[1])===0 ? 40 : Number(code[1])*10;

    $("thickness").value = Number(code.slice(2));

    update();
});

$("reset").addEventListener("click",() => {

    fields.forEach(name => {
        $(name).value = defaults[name];
    });

    $("preset").value = "2412";
    $("material").selectedIndex = 0;
    $("condition").selectedIndex = 0;
    $("age").value = 0;
    $("span").value = 150;

    update();
});

$("pause").addEventListener("click",() => {

    moving = !moving;

    $("pause").textContent =
        moving ? "Pause Flow" : "Resume Flow";
});

$("pause").textContent =
    moving ? "Pause Flow" : "Resume Flow";

window.addEventListener("resize",update);

// ANIMATION LOOP

let previous = performance.now();

function animate(now) {

    const dt = Math.min((now-previous)/1000,0.05);

    previous = now;

    if (moving && !document.hidden) {
        time += dt;
        drawFlow();
    }

    requestAnimationFrame(animate);
}

update();

requestAnimationFrame(animate);
