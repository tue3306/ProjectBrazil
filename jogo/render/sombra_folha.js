// Sombra da copa: o cartão de folha só tapa o sol onde há folha desenhada. Sem isto a árvore faria sombra de papelão quadrado.
import { T } from './pecas.js';
import { U } from './material.js';
let m = null;
export function sombraDeFolha() {
  if (m) return m; m = new T.MeshDepthMaterial({ side: T.DoubleSide }); m.customProgramCacheKey = () => 'sombra-folha';
  m.onBeforeCompile = (s) => {
    s.uniforms.uTex = U.uTex;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float sup; attribute vec4 aux; varying vec3 vFolha;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vFolha=sup>299.5?vec3(aux.yz,sup-300.):vec3(0.,0.,-1.);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform highp sampler2DArray uTex; varying vec3 vFolha;').replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n if(vFolha.z>-.5 && texture(uTex,vec3(vFolha.xy,floor(vFolha.z+.5))).a<.45) discard;');
  }; return m;
}
