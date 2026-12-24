import * as THREE from 'three';

export interface SceneAuditReport {
  meshCount: number;
  instancedMeshCount: number;
  totalTriangles: number;
  uniqueGeometries: number;
  uniqueMaterials: number;
  uniqueTextures: number;
  nonPbrMaterials: Array<{ name: string; type: string; exempt: boolean }>;
  missingNormals: string[];
  zeroScaleObjects: string[];
  negativeScaleObjects: string[];
  uncalibratedMetals: string[];
}

/**
 * Runs a deterministic structural and material calibration audit on the live THREE.Scene.
 * Reports findings to console without altering scene objects or adding UI clutter.
 */
export function auditScene(scene: THREE.Scene): SceneAuditReport {
  const geometries = new Set<string>();
  const materials = new Set<string>();
  const textures = new Set<string>();

  let meshCount = 0;
  let instancedMeshCount = 0;
  let totalTriangles = 0;

  const nonPbrMaterials: Array<{ name: string; type: string; exempt: boolean }> = [];
  const missingNormals: string[] = [];
  const zeroScaleObjects: string[] = [];
  const negativeScaleObjects: string[] = [];
  const uncalibratedMetals: string[] = [];

  scene.traverse((obj) => {
    const label = obj.name || obj.type;

    if (obj.scale.x === 0 || obj.scale.y === 0 || obj.scale.z === 0) {
      zeroScaleObjects.push(label);
    } else if (obj.scale.x < 0 || obj.scale.y < 0 || obj.scale.z < 0) {
      negativeScaleObjects.push(label);
    }

    if ((obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      const isInstanced = (mesh as THREE.InstancedMesh).isInstancedMesh;
      if (isInstanced) instancedMeshCount += 1;
      else meshCount += 1;

      const geo = mesh.geometry;
      if (geo) {
        geometries.add(geo.uuid);
        if (!geo.attributes.normal) {
          missingNormals.push(label);
        }
        const instanceFactor = isInstanced ? (mesh as THREE.InstancedMesh).count : 1;
        if (geo.index) {
          totalTriangles += (geo.index.count / 3) * instanceFactor;
        } else if (geo.attributes.position) {
          totalTriangles += (geo.attributes.position.count / 3) * instanceFactor;
        }
      }

      const matList = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      matList.forEach((mat) => {
        if (!mat || materials.has(mat.uuid)) return;
        materials.add(mat.uuid);

        // Collect textures referenced by PBR maps
        const m = mat as THREE.MeshStandardMaterial & {
          clearcoatNormalMap?: THREE.Texture | null;
          roughnessMap?: THREE.Texture | null;
        };
        [
          m.map,
          m.bumpMap,
          m.normalMap,
          m.roughnessMap,
          m.metalnessMap,
          m.aoMap,
          m.emissiveMap,
          m.clearcoatNormalMap,
        ].forEach((tex) => {
          if (tex) textures.add(tex.uuid);
        });

        const isPbr =
          mat.type === 'MeshStandardMaterial' || mat.type === 'MeshPhysicalMaterial';

        if (!isPbr) {
          // Contact shadow decals are intentionally unlit transparent alpha planes
          const exempt =
            Boolean(mat.userData?.auditExempt) ||
            (mat.transparent && label.includes('contact-shadow'));
          nonPbrMaterials.push({ name: mat.name || label, type: mat.type, exempt });
        } else if (m.metalness > 0.7 && m.roughness === 0) {
          uncalibratedMetals.push(mat.name || label);
        }
      });
    }
  });

  const report: SceneAuditReport = {
    meshCount,
    instancedMeshCount,
    totalTriangles: Math.round(totalTriangles),
    uniqueGeometries: geometries.size,
    uniqueMaterials: materials.size,
    uniqueTextures: textures.size,
    nonPbrMaterials,
    missingNormals,
    zeroScaleObjects,
    negativeScaleObjects,
    uncalibratedMetals,
  };

  if (typeof console !== 'undefined' && console.info) {
    const unexpectedNonPbr = nonPbrMaterials.filter((entry) => !entry.exempt);
    console.info('[SceneAudit]', {
      meshes: report.meshCount,
      instancedMeshes: report.instancedMeshCount,
      triangles: report.totalTriangles,
      geometries: report.uniqueGeometries,
      materials: report.uniqueMaterials,
      textures: report.uniqueTextures,
      nonPbrWarnings: unexpectedNonPbr,
      missingNormals: report.missingNormals,
      zeroScale: report.zeroScaleObjects,
      negativeScale: report.negativeScaleObjects,
      uncalibratedMetals: report.uncalibratedMetals,
    });
  }

  return report;
}
