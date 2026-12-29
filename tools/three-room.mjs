// The parts of three.js that pets/room3d.js uses. The site never runs this file; it only makes
// assets/vendor/three-room.js, which is committed. To add a part or update three.js, edit the list, then:
//   npm install --no-save three@0.188.0 esbuild
//   npx esbuild tools/three-room.mjs --bundle --minify --format=esm --legal-comments=inline --outfile=assets/vendor/three-room.js
// and raise the ?v= number after three-room.js at the top of pets/room3d.js.
export { AdditiveBlending, Bone, BoxGeometry, BufferGeometry, CatmullRomCurve3, CircleGeometry, Color, CylinderGeometry, DirectionalLight, DoubleSide, ExtrudeGeometry, Float32BufferAttribute, Group, HemisphereLight, IcosahedronGeometry, LatheGeometry, LinearFilter, LinearMipmapLinearFilter, Mesh, MeshBasicMaterial, MeshStandardMaterial, NeutralToneMapping, Path, PerspectiveCamera, PlaneGeometry, PointLight, Points, PointsMaterial, Raycaster, RepeatWrapping, RingGeometry, SRGBColorSpace, Scene, Shape, ShapeGeometry, Skeleton, SkinnedMesh, SphereGeometry, Texture, TorusGeometry, TubeGeometry, Uint16BufferAttribute, Vector2, Vector3, WebGLRenderer } from "three";
export { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
export { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
