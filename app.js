// --- 1. Definición de Roles y DOM ---
const roles = [
    { id: "1", hp: 120, atk: 10, def: 20 },
    { id: "2", hp: 60, atk: 25, def: 5 },
    { id: "3", hp: 90, atk: 15, def: 10 }
];

const btnGuardar = document.getElementById('btn-guardar');
const btnConectar = document.getElementById('btn-conectar');
const statusMessage = document.getElementById('status-message');
const battleArena = document.getElementById('battle-arena');
const btnAtacar = document.getElementById('btn-atacar');
const battleLog = document.getElementById('battle-log');

let miIdJugador = null;
let maxHpMiMonstruo = 100;
let maxHpRival = 100;

function log(mensaje) {
    battleLog.innerHTML += `<div>> ${mensaje}</div>`;
    battleLog.scrollTop = battleLog.scrollHeight;
}

// Cargar datos previos si existen
window.addEventListener('DOMContentLoaded', () => {
    const equipo = JSON.parse(localStorage.getItem('miEquipoRPG'));
    if (equipo) {
        document.getElementById('m1-name').value = equipo[0].nombre;
        document.getElementById('m1-role').value = equipo[0].rolId;
    }
});

// --- 2. Lógica Local (Offline) ---
btnGuardar.addEventListener('click', () => {
    const monstruo1 = {
        nombre: document.getElementById('m1-name').value || "Desconocido",
        rolId: document.getElementById('m1-role').value
    };
    
    localStorage.setItem('miEquipoRPG', JSON.stringify([monstruo1]));
    
    statusMessage.style.color = "#a6e3a1";
    statusMessage.innerText = "¡Equipo guardado localmente! Listo para la batalla.";
});

// --- 3. Lógica Multijugador (Conexión a P6) ---
btnConectar.addEventListener('click', async () => {
    const equipoGuardado = JSON.parse(localStorage.getItem('miEquipoRPG'));
    if (!equipoGuardado) return;

    statusMessage.style.color = "#89b4fa";
    statusMessage.innerText = "⏳ Buscando oponente en la red...";
    
    document.getElementById('team-builder').style.display = 'none';
    battleArena.style.display = 'block';

    try {
        const miMonstruo = equipoGuardado[0]; 
        const miRol = roles.find(r => r.id === miMonstruo.rolId);
        maxHpMiMonstruo = miRol.hp;
        
        document.getElementById('my-name').innerText = miMonstruo.nombre;
        document.getElementById('my-hp').innerText = maxHpMiMonstruo;

        // AJUSTE 1: Armamos el objeto DatosMonstruo EXACTO como lo pide Java
        const datosMonstruo = {
            nombre: miMonstruo.nombre,
            hp: miRol.hp,
            atk: miRol.atk,
            defensa: miRol.def, // Asegúrate de que en tu clase Java se llame 'defensa'
            velocidad: 15       // Valor base para que Java pueda calcular turnos
        };

        const response = await fetch("http://localhost:5000/api/arena/conectar", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(datosMonstruo)
        });

        if (response.ok) {
            const data = await response.json();
            // Suponiendo que el /conectar solo devuelve el ID
            miIdJugador = data.idJugador;
            log(`¡Oponente encontrado! Eres el Jugador ${miIdJugador}.`);
            btnAtacar.disabled = false; 
        }
    } catch (error) {
        log("❌ Error de red. Revisa la consola (F12).");
        console.error(error);
    }
});

// --- 4. Lógica Multijugador (Combate) ---
btnAtacar.addEventListener('click', async () => {
    btnAtacar.disabled = true;
    log("⏳ Ataque enviado... Esperando al rival.");

    try {
        const equipoGuardado = JSON.parse(localStorage.getItem('miEquipoRPG'));
        const miRol = roles.find(r => r.id === equipoGuardado[0].rolId);

        // AJUSTE 2: Armamos la PeticionTurno EXACTA que pide Java
        const peticionTurno = {
            idJugador: miIdJugador,
            accion: "ATACAR",
            monstruoActual: {
                nombre: document.getElementById('my-name').innerText,
                hp: parseInt(document.getElementById('my-hp').innerText),
                atk: miRol.atk,
                defensa: miRol.def,
                velocidad: 15
            }
        };

        // AJUSTE 3: Cambiamos la ruta a /turno
        const response = await fetch("http://localhost:5000/api/arena/turno", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(peticionTurno)
        });

        if (response.ok) {
            const estadoBatalla = await response.json();
            
            // IMPORTANTE: Ajusta 'miMonstruo' y 'rival' si tus variables en la clase EstadoBatalla se llaman diferente (ej. m1 y m2)
            const miHpActual = estadoBatalla.miMonstruo ? estadoBatalla.miMonstruo.hp : estadoBatalla.m1.hp;
            const rivalHpActual = estadoBatalla.rival ? estadoBatalla.rival.hp : estadoBatalla.m2.hp;

            document.getElementById('my-hp').innerText = miHpActual;
            document.getElementById('enemy-hp').innerText = rivalHpActual;
            
            document.getElementById('my-hp-bar').style.width = `${(Math.max(0, miHpActual) / maxHpMiMonstruo) * 100}%`;
            // Asumimos 100 como maxHp del rival temporalmente para la barra
            document.getElementById('enemy-hp-bar').style.width = `${(Math.max(0, rivalHpActual) / 100) * 100}%`;

            log(`Mensaje del árbitro: ${estadoBatalla.mensaje}`);

            if (miHpActual <= 0) {
                log("💀 Derrota. Tu monstruo fue destruido.");
            } else if (rivalHpActual <= 0) {
                log("🏆 ¡Victoria Magistral!");
            } else {
                btnAtacar.disabled = false; 
            }
        }
    } catch (error) {
        log("❌ Se perdió la conexión con el servidor Java.");
        console.error(error);
    }
});