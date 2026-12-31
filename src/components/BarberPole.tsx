// Poste 3D em CSS puro. O tamanho acompanha o font-size
export const BarberPole = ({ tamanho }:{ tamanho:number }) =>
  <span className="poste3d" style={{ fontSize:tamanho }} aria-hidden="true">
    <i className="esfera"/><i className="tampa"/>
    <i className="vidro"><i className="faixas"/></i>
    <i className="tampa base"/>
  </span>;
