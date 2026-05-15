// ========================
// CONFIGURACIÓN DE SUPABASE
// ========================
const SUPABASE_URL = 'https://hfxgkiiwjtercirxufbo.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhmeGdraWl3anRlcmNpcnh1ZmJvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzg4MTcxNTAsImV4cCI6MjA5NDM5MzE1MH0.3uN_N27euxPDGeT-grn77UvP5850n38_cQJ2ya2QDkY';

// Solo declaramos supabase si la librería está cargada
let supabase;
if (window.supabase) {
    supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
} else {
    console.error('Supabase no está disponible. Revisa la CDN.');
}

// ========================
// INDEXEDDB (wrapper mínimo)
// ========================
const DB_NAME = 'PanaderiaDB';
const DB_VERSION = 1;
let db;

function openDB() {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, DB_VERSION);
        request.onupgradeneeded = event => {
            const db = event.target.result;
            // Crear almacenes de objetos (tablas locales)
            db.createObjectStore('insumos', { keyPath: 'id' });
            db.createObjectStore('productos', { keyPath: 'id' });
            db.createObjectStore('lotes', { keyPath: 'id' });
            db.createObjectStore('producciones', { keyPath: 'id' });
            db.createObjectStore('movimientos_inventario', { keyPath: 'id' });
            db.createObjectStore('ventas', { keyPath: 'id' });
            db.createObjectStore('gastos', { keyPath: 'id' });
        };
        request.onsuccess = event => {
            db = event.target.result;
            resolve(db);
        };
        request.onerror = event => reject(event.target.error);
    });
}

// Inicializar DB al cargar
openDB().then(() => console.log('IndexedDB lista')).catch(err => console.error('Error abriendo IndexedDB', err));

// ========================
// INDICADOR ONLINE/OFFLINE
// ========================
function updateOnlineStatus() {
    const indicator = document.getElementById('offline-indicator');
    if (!navigator.onLine) {
        indicator.style.display = 'block';
    } else {
        indicator.style.display = 'none';
    }
}
window.addEventListener('online', updateOnlineStatus);
window.addEventListener('offline', updateOnlineStatus);
updateOnlineStatus(); // estado inicial

// ========================
// REGISTRO DEL SERVICE WORKER
// ========================
if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js')
        .then(reg => console.log('SW registrado:', reg.scope))
        .catch(err => console.log('Error SW:', err));
}

// ========================
// NAVEGACIÓN BÁSICA
// ========================
document.querySelectorAll('.nav-link[data-view]').forEach(link => {
    link.addEventListener('click', e => {
        e.preventDefault();
        document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
        link.classList.add('active');
        // Aquí cargaríamos la vista correspondiente (próximamente)
    });
});

// ========================
// SINCRONIZACIÓN MANUAL
// ========================
document.getElementById('btn-sync').addEventListener('click', async () => {
    if (!navigator.onLine) {
        alert('Sin conexión. Los datos se sincronizarán cuando vuelva la conexión.');
        return;
    }
    // Aquí irá la lógica real de sincronización
    document.getElementById('last-sync').textContent = new Date().toLocaleTimeString();
});

// ========================
// REGISTRO DE COMPRA (EJEMPLO MÍNIMO)
// ========================
async function registrarCompra(insumoId, cantidadCompra, costoUnitario) {
    if (!db) {
        console.error('IndexedDB no está lista');
        return;
    }
    const id = crypto.randomUUID();
    const movimiento = {
        id,
        fecha: new Date().toISOString().slice(0, 10),
        tipo: 'compra',
        insumo_id: insumoId,
        cantidad: cantidadCompra,
        motivo: null
    };
    const lote = {
        id: crypto.randomUUID(),
        insumo_id: insumoId,
        cantidad_inicial: cantidadCompra,
        cantidad_restante: cantidadCompra,
        costo_unitario: costoUnitario,
        fecha_compra: new Date().toISOString().slice(0, 10),
        movimiento_compra_id: id
    };

    // Guardar localmente (IndexedDB)
    const tx = db.transaction(['movimientos_inventario', 'lotes'], 'readwrite');
    tx.objectStore('movimientos_inventario').add(movimiento);
    tx.objectStore('lotes').add(lote);
    await tx.done;

    // Si hay conexión, sincronizar con Supabase
    if (navigator.onLine && supabase) {
        try {
            await supabase.from('movimientos_inventario').insert(movimiento);
            await supabase.from('lotes').insert(lote);
        } catch (error) {
            console.error('Error sincronizando compra:', error);
        }
    }
    actualizarVista();
}

// ========================
// ACTUALIZAR VISTA (placeholder)
// ========================
function actualizarVista() {
    // Aquí recalcularás los indicadores del dashboard desde IndexedDB
}

// ========================
// SINCRONIZACIÓN AL RECUPERAR CONEXIÓN
// ========================
window.addEventListener('online', () => {
    console.log('Conexión recuperada. Sincronizando...');
    // Disparar sincronización de la cola offline
});
