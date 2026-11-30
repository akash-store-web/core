import './DemoAviso.css';

// Aviso discreto para pantallas que aún usan datos de ejemplo (rama demo Sprint 4).
function DemoAviso({ texto = 'Datos de ejemplo' }) {
  return (
    <p className="DemoAviso" role="note">
      <span aria-hidden="true">●</span> {texto}
    </p>
  );
}

export default DemoAviso;
