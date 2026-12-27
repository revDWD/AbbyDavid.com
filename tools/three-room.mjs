// The parts of three.js that pets/room3d.js uses. The site never runs this file; it only makes
// assets/vendor/three-room.js, which is committed. To add a part or update three.js, edit the list, then:
//   npm install --no-save three@0.188.0 esbuild
//   npx esbuild tools/three-room.mjs --bundle --minify --format=esm --legal-comments=inline --outfile=assets/vendor/three-room.js
export { BoxGeometry, CatmullRomCurve3, CircleGeometry, Color, CylinderGeometry, DirectionalLight, DoubleSide, Group, HemisphereLight, IcosahedronGeometry, Mesh, MeshBasicMaterial, MeshStandardMaterial, NearestFilter, Path, PerspectiveCamera, PlaneGeometry, PointLight, Raycaster, RepeatWrapping, RingGeometry, SRGBColorSpace, Scene, Shape, ShapeGeometry, SphereGeometry, Texture, TorusGeometry, TubeGeometry, Vector2, Vector3, WebGLRenderer } from "three";
export { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
