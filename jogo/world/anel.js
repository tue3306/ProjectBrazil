// Anel de colunas: divide uma volta em peças que se repetem a cada quarto de volta. O mundo usa para saber a célula; o desenho, para saber a curva.
/** n (múltiplo de 4) peças num círculo de raio r em volta de uma quina de célula. Devolve [{ x, z, r, v, dx, dz, ang }]: célula relativa ao centro, giro do objeto, variante e o quanto o ponto exato foge do meio da célula (antes do giro). */
export function anel(n, r) {
  const q = n / 4, l = []; for (let v = 0; v < q; v++) {
    const ang = ((v + 0.5) / n) * Math.PI * 2, px = Math.cos(ang) * r, pz = Math.sin(ang) * r, cx = Math.floor(px) + 0.5, cz = Math.floor(pz) + 0.5; let a = cx, b = cz;
    for (let g = 0; g < 4; g++) { l.push({ x: Math.floor(a), z: Math.floor(b), r: g, v, dx: px - cx, dz: pz - cz, ang }); [a, b] = [b, -a]; } // girar 90° no desenho leva (x, z) para (z, -x)
  } return l;
}
