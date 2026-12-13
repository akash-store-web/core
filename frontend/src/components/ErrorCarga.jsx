import { Component } from 'react';
import './CargandoPagina.css';

/*
  T-11: si una sección diferida no se puede descargar, React lanza un error que, sin esto,
  deja la pantalla en blanco. Pasa sin internet o cuando se publicó una versión nueva y el
  navegador pide un archivo viejo que ya no existe: recargar lo soluciona.

  Los "error boundaries" de React todavía tienen que ser componentes de clase.
*/
class ErrorCarga extends Component {
  constructor(props) {
    super(props);
    this.state = { fallo: false };
  }

  static getDerivedStateFromError() {
    return { fallo: true };
  }

  componentDidCatch(error) {
    console.error('No se pudo cargar la sección:', error);
  }

  render() {
    if (!this.state.fallo) return this.props.children;
    return (
      <div className="CargandoPagina CargandoPagina--error" role="alert">
        <p className="CargandoPagina__titulo">No pudimos cargar esta sección</p>
        <p>Revisa tu conexión o recarga la página.</p>
        <button type="button" className="CargandoPagina__boton" onClick={() => window.location.reload()}>
          Recargar
        </button>
      </div>
    );
  }
}

export default ErrorCarga;
