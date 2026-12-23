// O que muda num corpo quando alguém mexe nele. O desenho fica em render/mortos_*.js.
/** Puxado pelos braços de uma célula para outra: anda junto, a cabeça fica do lado de quem puxa e a pose em que ele caiu se desfaz. semente guarda a cara dele quando o objeto troca de número. */
export function corpoPuxado(o, x, z) {
  const dx = x - o.x, dz = z - o.z, casas = (v) => Math.round(v * 100) / 100;
  return { px: casas((o.px ?? o.x + 0.5) + dx), pz: casas((o.pz ?? o.z + 0.5) + dz), ang: dx || dz ? casas(Math.atan2(-dx, -dz)) : o.ang, pouso: undefined, pose: undefined, py: undefined, semente: o.semente ?? (o.ser ? undefined : o.id) };
}
/** O que o desenho escolheu para quem caiu à vista (nome da pose, variante, lado, giro e ponto) vai junto com o corpo, e ele não muda de jeito quando o jogo é aberto de novo. chagas: onde os golpes pegaram, [x, y, z, raio, tipo] na pele. */
export const pousoDe = (s) => ({ ...(s?.pouso ? { pouso: { ...s.pouso } } : {}), ...(s?.chagas?.length ? { chagas: s.chagas } : {}), ...(s?.ao_meio ? { ao_meio: true } : {}) });
