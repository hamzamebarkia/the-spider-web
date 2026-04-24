/* ═══════════════════════════════════════════════════════════════
   THE SPIDER'S WEB — Core Data & Graph Engine
   ═══════════════════════════════════════════════════════════════ */

// ── PHANTOM TROUPE MEMBERS ──────────────────────────────────────
const MEMBERS = [
    { id: 0,  name: "Chrollo",   color: "#c41e3a" },
    { id: 1,  name: "Nobunaga",  color: "#e67e22" },
    { id: 2,  name: "Feitan",    color: "#8e44ad" },
    { id: 3,  name: "Machi",     color: "#e84393" },
    { id: 4,  name: "Kalluto",   color: "#6c5ce7" },
    { id: 5,  name: "Phinks",    color: "#d35400" },
    { id: 6,  name: "Shalnark",  color: "#27ae60" },
    { id: 7,  name: "Franklin",  color: "#2980b9" },
    { id: 8,  name: "Shizuku",   color: "#16a085" },
    { id: 9,  name: "Pakunoda",  color: "#f39c12" },
    { id: 10, name: "Bonolenov", color: "#1abc9c" },
    { id: 11, name: "Uvogin",    color: "#e74c3c" },
    { id: 12, name: "Kortopi",   color: "#95a5a6" }
];

let edgeIdCounter = 0;
let edges = [];
let mstEdges = [];
let anomalies = [];
let highlightedNode = -1;
let highlightedEdges = [];
let hoveredEdge = null;
let nodePositions = [];
let animFrame = 0;

// ── INITIAL EDGES (including one CURSED edge) ───────────────────
const INITIAL_EDGES = [
    [0, 1, 5], [0, 2, 7], [0, 3, 4], [0, 9, 6],
    [1, 5, 3], [1, 11, 8], [2, 5, 6], [2, 7, 10],
    [3, 8, 4], [3, 6, 9], [4, 2, 5], [5, 11, 7],
    [6, 9, 3], [7, 10, 8], [8, 12, 2], [9, 12, 11],
    [10, 11, 6], [10, 12, 4], [0, 7, -3], // ← CURSED EDGE
    [1, 3, 12], [4, 8, 15], [6, 7, 9]
];

// ══════════════════════════════════════════════════════════════════
// GRAPH OPERATIONS
// ══════════════════════════════════════════════════════════════════

function addEdge(nodeA, nodeB, weight) {
    if (nodeA === nodeB) return null;
    const dup = edges.find(e => 
        (e.a === nodeA && e.b === nodeB) || (e.a === nodeB && e.b === nodeA));
    if (dup) return null;
    const edge = { id: edgeIdCounter++, a: nodeA, b: nodeB, w: weight, status: "clean" };
    edges.push(edge);
    return edge;
}

function removeEdge(edgeId) {
    const idx = edges.findIndex(e => e.id === edgeId);
    if (idx === -1) return false;
    edges.splice(idx, 1);
    return true;
}

function updateWeight(edgeId, newWeight) {
    const edge = edges.find(e => e.id === edgeId);
    if (!edge) return false;
    edge.w = newWeight;
    return true;
}

// ══════════════════════════════════════════════════════════════════
// ANOMALY DETECTION
// ══════════════════════════════════════════════════════════════════

function detectAnomaly() {
    anomalies = [];
    const weights = edges.filter(e => e.w > 0).map(e => e.w);
    const mean = weights.length ? weights.reduce((a,b) => a+b, 0) / weights.length : 0;
    const stddev = weights.length ? Math.sqrt(weights.reduce((s,w) => s + (w-mean)**2, 0) / weights.length) : 0;
    const threshold = mean + 2 * stddev;

    edges.forEach(e => {
        if (e.w <= 0) {
            e.status = "cursed";
            anomalies.push({ edge: e, level: "CURSED",
                reason: `Non-positive weight (${e.w}) violates stability. This thread is corrupted.` });
        } else if (e.a === e.b) {
            e.status = "cursed";
            anomalies.push({ edge: e, level: "CURSED", reason: "Self-loop detected." });
        } else if (weights.length > 2 && e.w > threshold) {
            e.status = "suspicious";
            anomalies.push({ edge: e, level: "SUSPICIOUS",
                reason: `Weight ${e.w} exceeds threshold ${threshold.toFixed(1)} (μ+2σ). Abnormally strong.` });
        } else {
            e.status = "clean";
        }
    });
    return anomalies;
}

// ══════════════════════════════════════════════════════════════════
// KRUSKAL'S MST with UNION-FIND
// ══════════════════════════════════════════════════════════════════

function computeMST() {
    const parent = Array.from({length: 13}, (_, i) => i);
    const rank = new Array(13).fill(0);

    function find(x) {
        while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; }
        return x;
    }
    function union(a, b) {
        const ra = find(a), rb = find(b);
        if (ra === rb) return false;
        if (rank[ra] < rank[rb]) parent[ra] = rb;
        else if (rank[ra] > rank[rb]) parent[rb] = ra;
        else { parent[rb] = ra; rank[ra]++; }
        return true;
    }

    // Filter out cursed edges, sort by weight
    const valid = edges.filter(e => e.status !== "cursed").sort((a, b) => a.w - b.w);
    mstEdges = [];
    let totalWeight = 0;

    for (const e of valid) {
        if (union(e.a, e.b)) {
            mstEdges.push(e);
            totalWeight += e.w;
            if (mstEdges.length === 12) break;
        }
    }

    // Count components
    const roots = new Set();
    for (let i = 0; i < 13; i++) roots.add(find(i));

    return { edges: mstEdges, totalWeight, components: roots.size };
}

// ══════════════════════════════════════════════════════════════════
// NODE SEARCH
// ══════════════════════════════════════════════════════════════════

function searchNode(nodeId) {
    return edges.filter(e => e.a === nodeId || e.b === nodeId).map(e => ({
        edge: e,
        neighbor: e.a === nodeId ? e.b : e.a
    }));
}

// ══════════════════════════════════════════════════════════════════
// CANVAS RENDERING
// ══════════════════════════════════════════════════════════════════

const canvas = document.getElementById("graph-canvas");
const ctx = canvas.getContext("2d");

function resizeCanvas() {
    const container = document.getElementById("graph-container");
    canvas.width = container.clientWidth * window.devicePixelRatio;
    canvas.height = container.clientHeight * window.devicePixelRatio;
    canvas.style.width = container.clientWidth + "px";
    canvas.style.height = container.clientHeight + "px";
    ctx.setTransform(window.devicePixelRatio, 0, 0, window.devicePixelRatio, 0, 0);
    calculateNodePositions();
}

function calculateNodePositions() {
    const w = canvas.width / window.devicePixelRatio;
    const h = canvas.height / window.devicePixelRatio;
    const cx = w / 2, cy = h / 2;
    const radius = Math.min(w, h) * 0.36;
    nodePositions = MEMBERS.map((m, i) => {
        if (i === 0) return { x: cx, y: cy }; // Chrollo at center
        const angle = ((i - 1) / 12) * Math.PI * 2 - Math.PI / 2;
        return { x: cx + radius * Math.cos(angle), y: cy + radius * Math.sin(angle) };
    });
}

function drawGraph() {
    const w = canvas.width / window.devicePixelRatio;
    const h = canvas.height / window.devicePixelRatio;
    ctx.clearRect(0, 0, w, h);
    animFrame++;

    // Draw web rings
    const cx = w / 2, cy = h / 2;
    const maxR = Math.min(w, h) * 0.36;
    for (let r = 1; r <= 3; r++) {
        ctx.beginPath();
        ctx.arc(cx, cy, maxR * r / 3, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(100, 80, 140, ${0.06 + Math.sin(animFrame * 0.02) * 0.02})`;
        ctx.lineWidth = 0.5;
        ctx.stroke();
    }

    // Draw edges
    edges.forEach(e => {
        const pA = nodePositions[e.a], pB = nodePositions[e.b];
        if (!pA || !pB) return;
        const isMST = mstEdges.includes(e);
        const isHL = highlightedEdges.includes(e.id);
        const isHov = hoveredEdge === e.id;

        ctx.beginPath();
        ctx.moveTo(pA.x, pA.y);
        ctx.lineTo(pB.x, pB.y);

        if (e.status === "cursed") {
            ctx.strokeStyle = `rgba(255, 45, 85, ${0.4 + Math.sin(animFrame * 0.08) * 0.3})`;
            ctx.lineWidth = isHov ? 3 : 2;
            ctx.setLineDash([6, 4]);
        } else if (isMST) {
            ctx.strokeStyle = isHL ? "#1abc9c" : `rgba(26, 188, 156, ${0.7 + Math.sin(animFrame * 0.03) * 0.2})`;
            ctx.lineWidth = isHov ? 4 : (isHL ? 3.5 : 2.5);
            ctx.setLineDash([]);
            // MST glow
            ctx.shadowColor = "#1abc9c";
            ctx.shadowBlur = isHov ? 15 : 8;
        } else if (e.status === "suspicious") {
            ctx.strokeStyle = `rgba(241, 196, 15, ${0.5 + Math.sin(animFrame * 0.05) * 0.2})`;
            ctx.lineWidth = isHov ? 3 : 1.5;
            ctx.setLineDash([4, 3]);
        } else {
            ctx.strokeStyle = isHL ? "rgba(155, 89, 182, 0.7)" : "rgba(100, 90, 140, 0.25)";
            ctx.lineWidth = isHov ? 2.5 : (isHL ? 2 : 1);
            ctx.setLineDash([]);
        }
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.shadowBlur = 0;

        // Weight label
        if (isMST || isHov || isHL) {
            const mx = (pA.x + pB.x) / 2, my = (pA.y + pB.y) / 2;
            ctx.font = "bold 11px Orbitron, sans-serif";
            ctx.fillStyle = e.status === "cursed" ? "#ff2d55" : isMST ? "#1abc9c" : "#9b59b6";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(e.w, mx, my - 8);
        }
    });

    // Draw nodes
    MEMBERS.forEach((m, i) => {
        const p = nodePositions[i];
        if (!p) return;
        const isHL = highlightedNode === i;
        const r = i === 0 ? 22 : 16;
        const pulse = Math.sin(animFrame * 0.04 + i) * 2;

        // Glow
        if (isHL || i === 0) {
            ctx.beginPath();
            ctx.arc(p.x, p.y, r + 8 + pulse, 0, Math.PI * 2);
            const grad = ctx.createRadialGradient(p.x, p.y, r, p.x, p.y, r + 12 + pulse);
            grad.addColorStop(0, isHL ? "rgba(26, 188, 156, 0.3)" : "rgba(196, 30, 58, 0.25)");
            grad.addColorStop(1, "transparent");
            ctx.fillStyle = grad;
            ctx.fill();
        }

        // Node circle
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        const ng = ctx.createRadialGradient(p.x - 3, p.y - 3, 0, p.x, p.y, r);
        ng.addColorStop(0, m.color);
        ng.addColorStop(1, shadeColor(m.color, -40));
        ctx.fillStyle = ng;
        ctx.fill();
        ctx.strokeStyle = isHL ? "#1abc9c" : "rgba(255,255,255,0.15)";
        ctx.lineWidth = isHL ? 2.5 : 1;
        ctx.stroke();

        // Spider number
        ctx.font = `bold ${i === 0 ? 11 : 9}px Orbitron, sans-serif`;
        ctx.fillStyle = "#fff";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(`#${i}`, p.x, p.y);

        // Name below
        ctx.font = "600 10px Rajdhani, sans-serif";
        ctx.fillStyle = "rgba(232, 230, 240, 0.8)";
        ctx.fillText(m.name, p.x, p.y + r + 12);
    });

    requestAnimationFrame(drawGraph);
}

function shadeColor(hex, percent) {
    let r = parseInt(hex.slice(1,3), 16), g = parseInt(hex.slice(3,5), 16), b = parseInt(hex.slice(5,7), 16);
    r = Math.max(0, Math.min(255, r + percent)); 
    g = Math.max(0, Math.min(255, g + percent));
    b = Math.max(0, Math.min(255, b + percent));
    return `rgb(${r},${g},${b})`;
}

// ══════════════════════════════════════════════════════════════════
// PARTICLES BACKGROUND
// ══════════════════════════════════════════════════════════════════

function initParticles() {
    const pc = document.getElementById("particles-bg");
    const pCtx = pc.getContext("2d");
    pc.width = window.innerWidth; pc.height = window.innerHeight;
    const particles = Array.from({length: 50}, () => ({
        x: Math.random() * pc.width, y: Math.random() * pc.height,
        vx: (Math.random() - 0.5) * 0.3, vy: (Math.random() - 0.5) * 0.3,
        r: Math.random() * 1.5 + 0.5, a: Math.random() * 0.3 + 0.1
    }));
    function animP() {
        pCtx.clearRect(0, 0, pc.width, pc.height);
        particles.forEach(p => {
            p.x += p.vx; p.y += p.vy;
            if (p.x < 0) p.x = pc.width; if (p.x > pc.width) p.x = 0;
            if (p.y < 0) p.y = pc.height; if (p.y > pc.height) p.y = 0;
            pCtx.beginPath();
            pCtx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
            pCtx.fillStyle = `rgba(196, 30, 58, ${p.a})`;
            pCtx.fill();
        });
        requestAnimationFrame(animP);
    }
    animP();
    window.addEventListener("resize", () => { pc.width = window.innerWidth; pc.height = window.innerHeight; });
}

// ══════════════════════════════════════════════════════════════════
// UI UPDATES
// ══════════════════════════════════════════════════════════════════

function refreshAll() {
    detectAnomaly();
    const mst = computeMST();
    updateMSTDisplay(mst);
    updateAnomalyDisplay();
    updateEdgeSelects();
}

function updateMSTDisplay(mst) {
    document.getElementById("mst-total-weight").textContent = mst.totalWeight;
    document.getElementById("mst-edge-count").textContent = mst.edges.length;
    document.getElementById("mst-weight-display").textContent = mst.totalWeight;
    document.getElementById("mst-components").textContent = mst.components;

    const ul = document.getElementById("mst-edges-ul");
    ul.innerHTML = "";
    mst.edges.forEach(e => {
        const li = document.createElement("li");
        li.innerHTML = `<span class="edge-nodes">${MEMBERS[e.a].name} ↔ ${MEMBERS[e.b].name}</span><span class="edge-weight">w:${e.w}</span>`;
        ul.appendChild(li);
    });
}

function updateAnomalyDisplay() {
    const div = document.getElementById("anomaly-report");
    if (anomalies.length === 0) {
        div.innerHTML = '<div class="anomaly-clear">✓ ALL THREADS CLEAN — No anomalies detected</div>';
        return;
    }
    div.innerHTML = anomalies.map(a => `
        <div class="anomaly-item ${a.level.toLowerCase()}">
            <span class="anomaly-edge">${a.level}: #${a.edge.a} ${MEMBERS[a.edge.a].name} ↔ #${a.edge.b} ${MEMBERS[a.edge.b].name} (w:${a.edge.w})</span>
            <span class="anomaly-reason">${a.reason}</span>
        </div>
    `).join("");
}

function updateEdgeSelects() {
    const removeSel = document.getElementById("remove-edge-select");
    const updateSel = document.getElementById("update-edge-select");
    const opts = edges.map(e => `<option value="${e.id}">#${e.a} ${MEMBERS[e.a].name} ↔ #${e.b} ${MEMBERS[e.b].name} (w:${e.w})</option>`).join("");
    removeSel.innerHTML = opts;
    updateSel.innerHTML = opts;
}

function populateNodeSelects() {
    const opts = MEMBERS.map(m => `<option value="${m.id}">#${m.id} ${m.name}</option>`).join("");
    ["add-nodeA", "add-nodeB", "search-node"].forEach(id => {
        document.getElementById(id).innerHTML = opts;
    });
}

function buildLegend() {
    const div = document.getElementById("legend-list");
    div.innerHTML = MEMBERS.map(m => `
        <div class="legend-item" onclick="handleSearchNodeById(${m.id})">
            <span class="legend-dot" style="background:${m.color};color:${m.color}"></span>
            <span class="legend-number">#${m.id}</span>
            <span class="legend-name">${m.name}</span>
        </div>
    `).join("");
}

function notify(msg, type = "success") {
    const el = document.getElementById("notification");
    const txt = document.getElementById("notification-text");
    txt.textContent = msg;
    el.className = `notification show ${type}`;
    setTimeout(() => { el.className = "notification hidden"; }, 2500);
}

// ══════════════════════════════════════════════════════════════════
// EVENT HANDLERS
// ══════════════════════════════════════════════════════════════════

function handleAddEdge() {
    const a = parseInt(document.getElementById("add-nodeA").value);
    const b = parseInt(document.getElementById("add-nodeB").value);
    const w = parseInt(document.getElementById("add-weight").value);
    if (a === b) return notify("Cannot connect a member to themselves!", "error");
    if (isNaN(w)) return notify("Invalid weight!", "error");
    const result = addEdge(a, b, w);
    if (!result) return notify("Connection already exists!", "warning");
    refreshAll();
    notify(`Thread forged: ${MEMBERS[a].name} ↔ ${MEMBERS[b].name} (w:${w})`);
}

function handleRemoveEdge() {
    const id = parseInt(document.getElementById("remove-edge-select").value);
    if (isNaN(id)) return notify("No edge selected!", "error");
    const e = edges.find(x => x.id === id);
    if (removeEdge(id)) {
        refreshAll();
        notify(`Thread severed: ${MEMBERS[e.a].name} ↔ ${MEMBERS[e.b].name}`, "warning");
    }
}

function handleUpdateWeight() {
    const id = parseInt(document.getElementById("update-edge-select").value);
    const w = parseInt(document.getElementById("update-weight").value);
    if (isNaN(id) || isNaN(w)) return notify("Invalid input!", "error");
    if (updateWeight(id, w)) {
        refreshAll();
        notify(`Weight updated to ${w}`);
    }
}

function handleSearchNode() {
    const id = parseInt(document.getElementById("search-node").value);
    handleSearchNodeById(id);
}

function handleSearchNodeById(id) {
    highlightedNode = id;
    const results = searchNode(id);
    highlightedEdges = results.map(r => r.edge.id);
    const div = document.getElementById("search-results");
    if (results.length === 0) {
        div.innerHTML = '<div class="result-item">No connections found.</div>';
    } else {
        div.innerHTML = results.map(r => 
            `<div class="result-item">↔ #${r.neighbor} ${MEMBERS[r.neighbor].name} — w:${r.edge.w} [${r.edge.status.toUpperCase()}]</div>`
        ).join("");
    }
    setTimeout(() => { highlightedNode = -1; highlightedEdges = []; }, 4000);
}

// ── CANVAS MOUSE INTERACTION ────────────────────────────────────

canvas.addEventListener("mousemove", (e) => {
    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left, my = e.clientY - rect.top;
    let found = null;

    for (const edge of edges) {
        const pA = nodePositions[edge.a], pB = nodePositions[edge.b];
        if (!pA || !pB) continue;
        const dist = pointToSegDist(mx, my, pA.x, pA.y, pB.x, pB.y);
        if (dist < 8) { found = edge; break; }
    }

    const tooltip = document.getElementById("edge-tooltip");
    if (found) {
        hoveredEdge = found.id;
        tooltip.style.display = "block";
        tooltip.style.left = (mx + 15) + "px";
        tooltip.style.top = (my - 10) + "px";
        document.getElementById("tooltip-title").textContent = 
            `${MEMBERS[found.a].name} ↔ ${MEMBERS[found.b].name}`;
        document.getElementById("tooltip-weight").textContent = `Weight: ${found.w}`;
        const statusEl = document.getElementById("tooltip-status");
        statusEl.textContent = found.status.toUpperCase();
        statusEl.className = `tooltip-status ${found.status}`;
    } else {
        hoveredEdge = null;
        tooltip.style.display = "none";
    }
});

function pointToSegDist(px, py, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay;
    const len2 = dx * dx + dy * dy;
    if (len2 === 0) return Math.hypot(px - ax, py - ay);
    let t = ((px - ax) * dx + (py - ay) * dy) / len2;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

// ══════════════════════════════════════════════════════════════════
// INITIALIZATION
// ══════════════════════════════════════════════════════════════════

window.addEventListener("load", () => {
    initParticles();
    resizeCanvas();
    window.addEventListener("resize", resizeCanvas);
    populateNodeSelects();
    buildLegend();

    // Load initial edges
    INITIAL_EDGES.forEach(([a, b, w]) => addEdge(a, b, w));
    refreshAll();
    drawGraph();
});
