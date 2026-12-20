import * as THREE from 'three'

/** A point on the Reznicekgasse street axis, between Salzergasse and Marktgasse. */
export const WORKSHOP_POINT = { x: -93.7, north: 123.2 }

/** Low-poly street workshop, built from the same simple lit geometry as the animated cars. */
export function createWorkshopTable() {
  const group = new THREE.Group()
  group.position.set(WORKSHOP_POINT.x, 0.08, -WORKSHOP_POINT.north)
  group.rotation.y = Math.atan2(13.4, 51.6)

  const wood = new THREE.MeshLambertMaterial({ color: '#b98352' })
  const woodEdge = new THREE.MeshLambertMaterial({ color: '#8e6545' })
  const bench = new THREE.MeshLambertMaterial({ color: '#d3a66f' })
  const paper = new THREE.MeshLambertMaterial({ color: '#fffaf1' })
  const ink = new THREE.MeshLambertMaterial({ color: '#5d9c79' })
  const skin = new THREE.MeshLambertMaterial({ color: '#cf9b75' })
  const shirts = ['#7ca49a', '#d08062', '#6c8cbb', '#a88bba', '#e4b85e', '#5b9680', '#bd7959', '#8a9ab0']
    .map((color) => new THREE.MeshLambertMaterial({ color }))

  const addBox = (width: number, height: number, depth: number, material: THREE.Material, x: number, y: number, z: number) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material)
    mesh.position.set(x, y, z)
    mesh.castShadow = true
    group.add(mesh)
  }

  addBox(28, 0.42, 3.2, wood, 0, 1.35, 0)
  addBox(28, 0.18, 3.2, woodEdge, 0, 1.03, 0)
  for (const x of [-12.8, 12.8]) for (const z of [-1.15, 1.15]) addBox(0.42, 1, 0.42, woodEdge, x, 0.55, z)
  for (const z of [-3.3, 3.3]) {
    addBox(26.5, 0.26, 0.9, bench, 0, 0.63, z)
    for (const x of [-12, 12]) addBox(0.35, 0.55, 0.35, woodEdge, x, 0.31, z)
  }

  const bodyGeometry = new THREE.CylinderGeometry(0.53, 0.7, 0.86, 6)
  const headGeometry = new THREE.SphereGeometry(0.43, 8, 6)
  for (const [row, z] of [-3.3, 3.3].entries()) {
    for (const [column, x] of [-10.5, -6.3, -2.1, 2.1, 6.3, 10.5].entries()) {
      const body = new THREE.Mesh(bodyGeometry, shirts[(row * 6 + column) % shirts.length])
      body.position.set(x, 1.17, z)
      const head = new THREE.Mesh(headGeometry, skin)
      head.position.set(x, 1.94, z)
      body.castShadow = head.castShadow = true
      group.add(body, head)
    }
  }

  for (const x of [-9, -3, 3, 9]) {
    addBox(2.4, 0.05, 1.5, paper, x, 1.6, 0)
    addBox(1.1, 0.025, 0.16, ink, x + 0.25, 1.64, -0.3)
  }

  return group
}

export function disposeWorkshopTable(group: THREE.Group) {
  const geometries = new Set<THREE.BufferGeometry>()
  const materials = new Set<THREE.Material>()
  group.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return
    geometries.add(object.geometry)
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) materials.add(material)
  })
  geometries.forEach((geometry) => geometry.dispose())
  materials.forEach((material) => material.dispose())
}
