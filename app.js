// ========================
// CONFIGURACIÓN DE SUPABASE
// ========================
const SUPABASE_URL = 'https://hfxgkiiwjtercirxufbo.supabase.co';  // Reemplaza con tu URL
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhmeGdraWl3anRlcmNpcnh1ZmJvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzg4MTcxNTAsImV4cCI6MjA5NDM5MzE1MH0.3uN_N27euxPDGeT-grn77UvP5850n38_cQJ2ya2QDkY'; // Reemplaza con tu anon key
const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

// ========================
// INDEXEDDB (wrapper con idb)
// ========================
// Para simplificar usaremos una pequeña capa casera, pero lo ideal es usar la librería 'idb'.
// Aquí una versión mínima funcional.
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
            // Se pueden añadir más según necesidad
        };
        request.onsuccess = event => {
            db = event.target.result;
            resolve(db);
        };
        request.onerror = event => reject(event.target.error);
    });
}

// Inicializar DB al cargar
openDB().then(() => console.log('IndexedDB lista'));

// ========================
// INDICADOR ONLINE/OFFLINE
// ========================
window.addEventListener('online', () => {
    document.getElementById('offline-indicator').style.display = 'none';
});
window.addEventListener('offline', () => {
    document.getElementById('offline-indicator').style.display = 'block';
});

// ========================
// REGISTRO DEL SERVICE WORKER
// ========================
if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js')
        .then(reg => console.log('SW registrado'))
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
        // Aquí cargaríamos la vista correspondiente (por ahora no implementado)
        // Se puede cargar contenido dinámico en #view-container
    });
});

// ========================
// SINCRONIZACIÓN MANUAL (placeholder)
// ========================
document.getElementById('btn-sync').addEventListener('click', async () => {
    if (!navigator.onLine) {
        alert('Sin conexión. Los datos se sincronizarán cuando vuelva la conexión.');
        return;
    }
    // En una versión real, aquí recorremos los cambios locales (cola) y los enviamos a Supabase.
    // También descargaríamos los datos remotos y actualizaríamos IndexedDB.
    document.getElementById('last-sync').textContent = new Date().toLocaleTimeString();
});

// ========================
// REGISTRO DE COMPRA (EJEMPLO MÍNIMO)
// ========================
async function registrarCompra(insumoId, cantidadCompra, costoUnitario) {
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
    if (navigator.onLine) {
        try {
            await supabase.from('movimientos_inventario').insert(movimiento);
            await supabase.from('lotes').insert(lote);
            // Luego ejecutar la función de ajuste de stock (si es necesario)
        } catch (error) {
            console.error('Error sincronizando compra:', error);
            // Queda en cola local para reintentar
        }
    }
    actualizarVista();
}

// Función placeholder para actualizar el dashboard
function actualizarVista() {
    // Lógica para recalcular indicadores desde IndexedDB
}

// Escuchar cambios online para sincronizar
window.addEventListener('online', () => {
    document.getElementById('offline-indicator').style.display = 'none';
    // Aquí se dispararía la sincronización de la cola offline
    console.log('Conexión recuperada. Sincronizando...');
});

// Si está offline al cargar
if (!navigator.onLine) {
    document.getElementById('offline-indicator').style.display = 'block';
}
