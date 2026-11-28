import * as THREE from 'three';
import { SkillVfxType } from '../data/types';

interface ActiveVfx {
  group: THREE.Group;
  age: number;
  duration: number;
  lightPos: THREE.Vector3;
  lightColor: number;
  lightIntensity: number;
  onUpdate: (dt: number, progress: number) => void;
}

interface BurstParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  spin: THREE.Vector3;
}

/**
 * Dramatic multi-stage 3D combat & MMORPG Skill VFX System.
 * Uses one pre-allocated pooled PointLight so spawning slashes or spells
 * NEVER triggers WebGL shader recompilation freezes or frame stutters.
 */
export class SkillVfxSystem {
  public root: THREE.Group;
  private vfxLight: THREE.PointLight;
  private effects: ActiveVfx[] = [];

  constructor(vfxLight: THREE.PointLight) {
    this.root = new THREE.Group();
    this.vfxLight = vfxLight;
  }

  public spawnBasicSlash(origin: THREE.Vector3, yaw: number, colorHex: number, heavy = false): void {
    const g = new THREE.Group();
    g.position.copy(origin).add(new THREE.Vector3(0, 1.5, 0));
    g.rotation.y = yaw;

    const radius = heavy ? 3.8 : 2.9;
    const matOuter = new THREE.MeshBasicMaterial({
      color: colorHex,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.96,
    });
    const matCore = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.96,
    });

    const arcOuter = new THREE.Mesh(
      new THREE.RingGeometry(radius * 0.45, radius, 22, 1, -Math.PI * 0.52, Math.PI * 1.04),
      matOuter
    );
    arcOuter.rotation.x = -Math.PI / 2;
    g.add(arcOuter);

    const arcCore = new THREE.Mesh(
      new THREE.RingGeometry(radius * 0.72, radius * 0.92, 22, 1, -Math.PI * 0.45, Math.PI * 0.9),
      matCore
    );
    arcCore.rotation.x = -Math.PI / 2;
    arcCore.position.y = 0.05;
    g.add(arcCore);

    const sparks: BurstParticle[] = [];
    const sGeo = new THREE.BoxGeometry(0.18, 0.18, 0.48);
    for (let i = 0; i < 10; i++) {
      const m = new THREE.Mesh(sGeo, i % 2 === 0 ? matCore : matOuter);
      const a = -0.8 + (i / 9) * 1.6;
      m.position.set(Math.sin(a) * radius * 0.75, 0, Math.cos(a) * radius * 0.75);
      g.add(m);
      sparks.push({
        mesh: m,
        vel: new THREE.Vector3(Math.sin(a) * 5.2, 1.5 + Math.random() * 2.5, Math.cos(a) * 5.2),
        spin: new THREE.Vector3(8, 10, 6),
      });
    }

    const forwardOffset = new THREE.Vector3(Math.sin(yaw) * 1.6, 0.8, Math.cos(yaw) * 1.6);
    const entry: ActiveVfx = {
      group: g,
      age: 0,
      duration: 0.34,
      lightPos: origin.clone().add(new THREE.Vector3(0, 1.5, 0)).add(forwardOffset),
      lightColor: colorHex,
      lightIntensity: 14,
      onUpdate: (dt, p) => {
        arcOuter.rotation.z = Math.PI * 0.1 + p * Math.PI * 0.95;
        arcCore.rotation.z = arcOuter.rotation.z;
        arcOuter.scale.setScalar(0.75 + p * 0.48);
        arcCore.scale.setScalar(0.78 + p * 0.48);
        matOuter.opacity = 1.0 - p;
        matCore.opacity = 1.0 - p * 1.1;
        entry.lightIntensity = 14 * (1 - p);
        for (const sp of sparks) {
          sp.mesh.position.addScaledVector(sp.vel, dt);
          sp.mesh.rotation.x += sp.spin.x * dt;
          sp.mesh.rotation.y += sp.spin.y * dt;
          sp.mesh.scale.setScalar(Math.max(0.01, 1 - p));
        }
      },
    };

    this.root.add(g);
    this.effects.push(entry);
  }

  public spawnSkill(
    type: SkillVfxType,
    origin: THREE.Vector3,
    targetPos: THREE.Vector3,
    yaw: number,
    colorHex: number
  ): void {
    const g = new THREE.Group();

    if (type === 'iaidoDash' || type === 'aegisCharge' || type === 'sovereignLance') {
      g.position.copy(origin);
      g.rotation.y = yaw;
      const len = Math.max(6.8, origin.distanceTo(targetPos));
      const mat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.96,
        side: THREE.DoubleSide,
      });
      const whiteMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.95,
        side: THREE.DoubleSide,
      });

      const beam = new THREE.Mesh(new THREE.PlaneGeometry(2.4, len), mat);
      beam.rotation.x = -Math.PI / 2;
      beam.position.set(0, 1.4, len * 0.5);
      g.add(beam);

      const coreBeam = new THREE.Mesh(new THREE.PlaneGeometry(0.9, len * 1.06), whiteMat);
      coreBeam.rotation.x = -Math.PI / 2;
      coreBeam.position.set(0, 1.46, len * 0.52);
      g.add(coreBeam);

      const ghosts: THREE.Mesh[] = [];
      for (let i = 0; i < 3; i++) {
        const ghost = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.58, 2.3, 8), mat.clone());
        ghost.position.set(0, 1.2, (i + 0.5) * (len / 3.4));
        g.add(ghost);
        ghosts.push(ghost);
      }

      const rings: THREE.Mesh[] = [];
      for (let i = 0; i < 4; i++) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(1.35 + i * 0.32, 0.14, 8, 22), mat.clone());
        ring.position.set(0, 1.45, 1.2 + i * (len * 0.25));
        g.add(ring);
        rings.push(ring);
      }

      const endSlash = new THREE.Mesh(
        new THREE.RingGeometry(1.4, 4.4, 24, 1, -Math.PI * 0.55, Math.PI * 1.1),
        whiteMat
      );
      endSlash.rotation.x = -Math.PI / 2;
      endSlash.position.set(0, 1.5, len);
      g.add(endSlash);

      const lightPos = origin
        .clone()
        .add(new THREE.Vector3(Math.sin(yaw) * len * 0.65, 2.4, Math.cos(yaw) * len * 0.65));

      this.root.add(g);
      const entry: ActiveVfx = {
        group: g,
        age: 0,
        duration: 0.78,
        lightPos,
        lightColor: colorHex,
        lightIntensity: 26,
        onUpdate: (_dt, p) => {
          mat.opacity = Math.max(0, 1.0 - p);
          whiteMat.opacity = Math.max(0, 1.0 - p * 1.15);
          beam.scale.x = 1.0 + p * 1.6;
          endSlash.scale.setScalar(0.65 + p * 0.95);
          ghosts.forEach((gh, idx) => {
            (gh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, (1 - p) * (0.65 - idx * 0.14));
          });
          rings.forEach((r, idx) => {
            r.scale.setScalar(0.85 + p * (2.0 + idx * 0.4));
            (r.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - p * 1.1);
          });
          entry.lightIntensity = 26 * (1 - p);
        },
      };
      this.effects.push(entry);
      return;
    }

    if (type === 'blossomCyclone' || type === 'whirlwindSteel' || type === 'eclipseSlash') {
      g.position.copy(origin).add(new THREE.Vector3(0, 1.25, 0));
      const ringMat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.95,
        side: THREE.DoubleSide,
      });
      const coreMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
      });

      const outer = new THREE.Mesh(new THREE.RingGeometry(2.6, 5.8, 32), ringMat);
      outer.rotation.x = -Math.PI / 2;
      g.add(outer);

      const mid = new THREE.Mesh(new THREE.RingGeometry(1.1, 2.2, 24), coreMat);
      mid.rotation.x = -Math.PI / 2;
      mid.position.y = 0.65;
      g.add(mid);

      const funnel = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 1.8, 3.8, 16, 1, true), ringMat);
      funnel.position.y = 1.6;
      g.add(funnel);

      const petals: { mesh: THREE.Mesh; angle: number; rad: number; h: number }[] = [];
      const pGeo = new THREE.BoxGeometry(0.42, 0.16, 0.36);
      for (let i = 0; i < 42; i++) {
        const m = new THREE.Mesh(pGeo, i % 4 === 0 ? coreMat : ringMat);
        const angle = (i / 42) * Math.PI * 2;
        const rad = 1.2 + Math.random() * 4.8;
        const h = (Math.random() - 0.2) * 3.0;
        m.position.set(Math.cos(angle) * rad, h, Math.sin(angle) * rad);
        g.add(m);
        petals.push({ mesh: m, angle, rad, h });
      }

      this.root.add(g);
      const entry: ActiveVfx = {
        group: g,
        age: 0,
        duration: 1.2,
        lightPos: origin.clone().add(new THREE.Vector3(0, 2.5, 0)),
        lightColor: colorHex,
        lightIntensity: 26,
        onUpdate: (dt, p) => {
          g.rotation.y += dt * 10.5;
          outer.scale.setScalar(0.55 + p * 0.95);
          mid.scale.setScalar(0.75 + p * 1.15);
          funnel.scale.set(0.6 + p * 0.75, 0.8 + p * 0.5, 0.6 + p * 0.75);
          petals.forEach((pt) => {
            pt.mesh.position.y = pt.h + p * 3.2;
            pt.mesh.rotation.x += dt * 7;
            pt.mesh.rotation.z += dt * 5;
          });
          ringMat.opacity = Math.max(0, 1.0 - p * p);
          coreMat.opacity = Math.max(0, 0.92 - p * 1.05);
          entry.lightIntensity = 26 * (1 - p);
        },
      };
      this.effects.push(entry);
      return;
    }

    if (type === 'dragonWave') {
      g.position.copy(origin);
      g.rotation.y = yaw;
      const mat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.96 });
      const coreMat = new THREE.MeshBasicMaterial({ color: 0xfff0b8, transparent: true, opacity: 0.98 });
      const waveHead = new THREE.Group();

      for (let i = -4; i <= 4; i++) {
        const h = 3.8 - Math.abs(i) * 0.35;
        const pillar = new THREE.Mesh(
          new THREE.ConeGeometry(0.78, h, 6),
          Math.abs(i) <= 1 ? coreMat : mat
        );
        pillar.position.set(i * 0.72, h * 0.45, -Math.abs(i) * 0.32);
        waveHead.add(pillar);
      }
      for (let i = -3; i <= 3; i++) {
        const backSpike = new THREE.Mesh(new THREE.ConeGeometry(0.65, 2.6, 5), mat);
        backSpike.position.set(i * 0.75, 1.1, -1.35 - Math.abs(i) * 0.25);
        waveHead.add(backSpike);
      }

      const embers: BurstParticle[] = [];
      const eGeo = new THREE.OctahedronGeometry(0.24, 0);
      for (let e = 0; e < 20; e++) {
        const em = new THREE.Mesh(eGeo, e % 2 === 0 ? coreMat : mat);
        em.position.set((Math.random() - 0.5) * 5.2, 0.4 + Math.random() * 1.8, (Math.random() - 0.5) * 2.2);
        waveHead.add(em);
        embers.push({
          mesh: em,
          vel: new THREE.Vector3((Math.random() - 0.5) * 1.8, 2.6 + Math.random() * 2.8, -1.5),
          spin: new THREE.Vector3(6, 6, 6),
        });
      }

      g.add(waveHead);
      this.root.add(g);

      const entry: ActiveVfx = {
        group: g,
        age: 0,
        duration: 1.0,
        lightPos: origin.clone().add(new THREE.Vector3(0, 2.6, 0)),
        lightColor: colorHex,
        lightIntensity: 30,
        onUpdate: (dt, p) => {
          waveHead.position.z = p * 12.5;
          waveHead.scale.set(1 + p * 0.65, 1.2 - p * 0.42, 1);
          entry.lightPos
            .copy(origin)
            .add(new THREE.Vector3(Math.sin(yaw) * p * 12.5, 2.6, Math.cos(yaw) * p * 12.5));
          mat.opacity = 1 - p * 0.92;
          coreMat.opacity = 1 - p * 0.92;
          entry.lightIntensity = 30 * (1 - p);
          for (const em of embers) {
            em.mesh.position.addScaledVector(em.vel, dt);
            em.mesh.rotation.x += em.spin.x * dt;
          }
        },
      };
      this.effects.push(entry);
      return;
    }

    if (type === 'thunderBolt' || type === 'judgementPillar') {
      g.position.copy(targetPos);
      const isThunder = type === 'thunderBolt';
      const mat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 1.0, side: THREE.DoubleSide });
      const coreMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 1.0 });

      if (isThunder) {
        let lx = 0;
        let lz = 0;
        for (let seg = 0; seg < 8; seg++) {
          const nx = seg === 0 ? 0 : (Math.random() - 0.5) * 1.65;
          const nz = seg === 0 ? 0 : (Math.random() - 0.5) * 1.65;
          const bolt = new THREE.Mesh(new THREE.BoxGeometry(0.55, 2.4, 0.55), seg % 2 === 0 ? coreMat : mat);
          bolt.position.set((lx + nx) * 0.5, seg * 2.0 + 1.0, (lz + nz) * 0.5);
          bolt.rotation.z = (nx - lx) * 0.35;
          g.add(bolt);

          if (seg === 2 || seg === 4 || seg === 6) {
            const branch = new THREE.Mesh(new THREE.BoxGeometry(0.28, 2.8, 0.28), mat);
            branch.position.set(nx + (seg % 4 === 0 ? 1.4 : -1.4), seg * 1.9, nz + 0.6);
            branch.rotation.z = seg % 4 === 0 ? -0.68 : 0.68;
            g.add(branch);
          }
          lx = nx;
          lz = nz;
        }
      } else {
        const outerCol = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.4, 18, 16, 1, true), mat);
        outerCol.position.y = 9.0;
        g.add(outerCol);
        const innerCol = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.15, 18, 12), coreMat);
        innerCol.position.y = 9.0;
        g.add(innerCol);
        for (let h = 0; h < 3; h++) {
          const halo = new THREE.Mesh(new THREE.TorusGeometry(2.6 + h * 0.7, 0.14, 8, 24), mat);
          halo.rotation.x = Math.PI / 2;
          halo.position.y = 2.2 + h * 3.4;
          g.add(halo);
        }
      }

      const groundRing = new THREE.Mesh(new THREE.RingGeometry(1.2, 4.8, 28), mat);
      groundRing.rotation.x = -Math.PI / 2;
      groundRing.position.y = 0.26;
      g.add(groundRing);

      const sparks: BurstParticle[] = [];
      const sGeo = new THREE.BoxGeometry(0.24, 0.24, 0.65);
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        const sp = new THREE.Mesh(sGeo, i % 2 === 0 ? coreMat : mat);
        sp.position.set(Math.cos(a) * 1.2, 0.5, Math.sin(a) * 1.2);
        sp.rotation.y = -a;
        g.add(sp);
        sparks.push({
          mesh: sp,
          vel: new THREE.Vector3(Math.cos(a) * (6 + Math.random() * 4), 2.5 + Math.random() * 4.5, Math.sin(a) * (6 + Math.random() * 4)),
          spin: new THREE.Vector3(9, 7, 5),
        });
      }

      this.root.add(g);
      const entry: ActiveVfx = {
        group: g,
        age: 0,
        duration: 0.95,
        lightPos: targetPos.clone().add(new THREE.Vector3(0, 4.0, 0)),
        lightColor: colorHex,
        lightIntensity: 34,
        onUpdate: (dt, p) => {
          mat.opacity = Math.max(0, 1 - p * 1.05);
          coreMat.opacity = Math.max(0, 1 - p * 1.2);
          groundRing.scale.setScalar(0.65 + p * 0.9);
          entry.lightIntensity = 34 * (1 - p);
          for (const sp of sparks) {
            sp.mesh.position.addScaledVector(sp.vel, dt);
            sp.vel.y -= 9.5 * dt;
            sp.mesh.rotation.x += sp.spin.x * dt;
          }
        },
      };
      this.effects.push(entry);
      return;
    }

    if (type === 'consecrateRing' || type === 'waterParry' || type === 'oathAura') {
      g.position.copy(origin);
      const mat = new THREE.MeshBasicMaterial({
        color: colorHex,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.94,
      });
      const whiteMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
      });

      const ringA = new THREE.Mesh(new THREE.RingGeometry(4.2, 5.1, 32), mat);
      ringA.rotation.x = -Math.PI / 2;
      ringA.position.y = 0.25;
      g.add(ringA);

      const tri1 = new THREE.Mesh(new THREE.RingGeometry(2.8, 3.2, 3), whiteMat);
      tri1.rotation.x = -Math.PI / 2;
      tri1.position.y = 0.28;
      g.add(tri1);
      const tri2 = new THREE.Mesh(new THREE.RingGeometry(2.8, 3.2, 3), whiteMat);
      tri2.rotation.x = -Math.PI / 2;
      tri2.rotation.z = Math.PI;
      tri2.position.y = 0.29;
      g.add(tri2);

      const motes: THREE.Mesh[] = [];
      const mGeo = new THREE.OctahedronGeometry(0.22, 0);
      for (let i = 0; i < 20; i++) {
        const a = (i / 20) * Math.PI * 2;
        const r = 1.5 + (i % 4) * 0.95;
        const m = new THREE.Mesh(mGeo, i % 3 === 0 ? whiteMat : mat);
        m.position.set(Math.cos(a) * r, (i % 5) * 0.35, Math.sin(a) * r);
        g.add(m);
        motes.push(m);
      }

      const duration = type === 'consecrateRing' ? 3.5 : 1.1;
      this.root.add(g);

      const entry: ActiveVfx = {
        group: g,
        age: 0,
        duration,
        lightPos: origin.clone().add(new THREE.Vector3(0, 2.4, 0)),
        lightColor: colorHex,
        lightIntensity: 20,
        onUpdate: (dt, p) => {
          ringA.rotation.z += dt * 1.6;
          tri1.rotation.z -= dt * 2.1;
          tri2.rotation.z -= dt * 2.1;
          const sc = type === 'consecrateRing' ? 1.0 + Math.sin(p * Math.PI * 5) * 0.04 : 0.72 + p * 0.9;
          ringA.scale.setScalar(sc);
          motes.forEach((m, idx) => {
            m.position.y += dt * (1.8 + (idx % 3) * 0.6);
            if (m.position.y > 4.2) m.position.y = 0.2;
            m.rotation.y += dt * 4;
          });
          mat.opacity = p > 0.75 ? (1 - p) * 4.0 : 0.94;
          whiteMat.opacity = mat.opacity * 0.85;
          entry.lightIntensity = 20 * (1 - p * 0.65);
        },
      };
      this.effects.push(entry);
      return;
    }

    // Sweeping Crescent Wave (vanguardCleave / cavalryArc)
    g.position.copy(origin).add(new THREE.Vector3(0, 1.45, 0));
    g.rotation.y = yaw;
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.96,
    });
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.96,
    });

    const sweep = new THREE.Mesh(
      new THREE.RingGeometry(2.2, 6.2, 28, 1, -Math.PI * 0.58, Math.PI * 1.16),
      mat
    );
    sweep.rotation.x = -Math.PI / 2;
    g.add(sweep);

    const innerSweep = new THREE.Mesh(
      new THREE.RingGeometry(3.8, 5.2, 28, 1, -Math.PI * 0.5, Math.PI),
      coreMat
    );
    innerSweep.rotation.x = -Math.PI / 2;
    innerSweep.position.y = 0.08;
    g.add(innerSweep);

    this.root.add(g);
    const entry: ActiveVfx = {
      group: g,
      age: 0,
      duration: 0.55,
      lightPos: origin.clone().add(new THREE.Vector3(Math.sin(yaw) * 3.0, 1.8, Math.cos(yaw) * 3.0)),
      lightColor: colorHex,
      lightIntensity: 24,
      onUpdate: (_dt, p) => {
        sweep.rotation.z = Math.PI * 0.1 + p * Math.PI * 0.85;
        innerSweep.rotation.z = sweep.rotation.z;
        sweep.scale.setScalar(0.82 + p * 0.55);
        innerSweep.scale.setScalar(0.82 + p * 0.55);
        mat.opacity = 1.0 - p;
        coreMat.opacity = 1.0 - p * 1.1;
        entry.lightIntensity = 24 * (1 - p);
      },
    };
    this.effects.push(entry);
  }

  private disposeGroupResources(group: THREE.Group): void {
    const geos = new Set<THREE.BufferGeometry>();
    const mats = new Set<THREE.Material>();
    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        if (obj.geometry) geos.add(obj.geometry);
        if (Array.isArray(obj.material)) obj.material.forEach((m) => mats.add(m));
        else if (obj.material) mats.add(obj.material);
      }
    });
    geos.forEach((g) => g.dispose());
    mats.forEach((m) => m.dispose());
  }

  public update(dt: number): void {
    let bestLight: ActiveVfx | null = null;

    for (let i = this.effects.length - 1; i >= 0; i--) {
      const fx = this.effects[i];
      fx.age += dt;
      const p = Math.min(1, fx.age / fx.duration);
      fx.onUpdate(dt, p);
      if (fx.age >= fx.duration) {
        this.root.remove(fx.group);
        this.disposeGroupResources(fx.group);
        this.effects.splice(i, 1);
      } else if (!bestLight || fx.lightIntensity > bestLight.lightIntensity) {
        bestLight = fx;
      }
    }

    if (bestLight && bestLight.lightIntensity > 0.1) {
      this.vfxLight.position.copy(bestLight.lightPos);
      this.vfxLight.color.setHex(bestLight.lightColor);
      this.vfxLight.intensity = bestLight.lightIntensity;
    } else {
      this.vfxLight.intensity = 0;
    }
  }
}
