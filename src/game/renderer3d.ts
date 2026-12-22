import {
  AmbientLight,
  Color,
  DirectionalLight,
  Fog,
  Group,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  SphereGeometry,
  Vector3,
  WebGLRenderer,
} from 'three';
import {
  cssColor,
  makeBuilding,
  makeHazard,
  makePalm,
  makePickup,
  makePlayerVehicle,
  makeShieldDome,
  makeTrafficVehicle,
  setTrailVisible,
} from './meshes';
import type { Hazard, Pickup, Screen, Traffic, VehicleDef, ZoneDef } from './types';
import { starterVehicle } from './vehicles';

export const PLAYER_Z = 0.9;
const LANE_W = 3.35;
const ROAD_LEN = 92;
const FAR_SPAN = 48;

export interface WorldFrame {
  screen: Screen;
  zone: ZoneDef;
  scroll: number;
  time: number;
  fever: boolean;
  turbo: boolean;
  playerX: number;
  lean: number;
  shield: number;
  shieldWarn: boolean;
  invuln: number;
  ride: VehicleDef;
  traffic: Traffic[];
  pickups: Pickup[];
  hazards: Hazard[];
  shake: number;
  showcase: 'title' | 'starter' | 'garage' | null;
  garageRide: VehicleDef | null;
}

interface Pooled<T> {
  key: string;
  node: T;
  used: boolean;
}

export class WorldRenderer {
  readonly canvas: HTMLCanvasElement;
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera: PerspectiveCamera;
  private readonly hemi: HemisphereLight;
  private readonly sunLight: DirectionalLight;
  private readonly ambient: AmbientLight;
  private readonly sunMesh: Mesh;
  private readonly road: Mesh;
  private readonly ground: Mesh;
  private readonly sidewalkL: Mesh;
  private readonly sidewalkR: Mesh;
  private readonly curbL: Mesh;
  private readonly curbR: Mesh;
  private readonly dashes: Mesh[] = [];
  private readonly palms: Group[] = [];
  private readonly buildingsL: Group[] = [];
  private readonly buildingsR: Group[] = [];
  private player: Group | null = null;
  private playerKey = '';
  private shield: Mesh;
  private starterScooter: Group;
  private starterCar: Group;
  private garageShow: Group | null = null;
  private garageKey = '';
  private trafficPool: Pooled<Group>[] = [];
  private pickupPool: Pooled<Group>[] = [];
  private hazardPool: Pooled<Group>[] = [];
  private zoneId = '';
  private look = new Vector3();
  private camPos = new Vector3();
  private tmp = new Vector3();
  private width = 360;
  private height = 640;
  private baseFov = 56;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.renderer = new WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.shadowMap.enabled = false;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.camera = new PerspectiveCamera(this.baseFov, 1, 0.1, 140);
    this.hemi = new HemisphereLight(0xfff3c4, 0x3d4a40, 1.05);
    this.sunLight = new DirectionalLight(0xfff1c2, 0.85);
    this.sunLight.position.set(8, 16, 6);
    this.ambient = new AmbientLight(0xffffff, 0.28);
    this.scene.add(this.hemi, this.sunLight, this.ambient);

    const plane = new PlaneGeometry(1, 1);
    this.ground = new Mesh(plane, new MeshLambertMaterial({ color: 0xe8c98a, flatShading: true }));
    this.ground.rotation.x = -Math.PI / 2;
    this.ground.scale.set(80, ROAD_LEN + 20, 1);
    this.ground.position.set(0, -0.02, -ROAD_LEN * 0.35);
    this.road = new Mesh(plane, new MeshLambertMaterial({ color: 0x4a5160, flatShading: true }));
    this.road.rotation.x = -Math.PI / 2;
    this.road.scale.set(LANE_W * 3.15, ROAD_LEN, 1);
    this.road.position.set(0, 0, -ROAD_LEN * 0.35);
    this.sidewalkL = new Mesh(plane, new MeshLambertMaterial({ color: 0xd9c7a2, flatShading: true }));
    this.sidewalkR = new Mesh(plane, new MeshLambertMaterial({ color: 0xd9c7a2, flatShading: true }));
    this.sidewalkL.rotation.x = -Math.PI / 2;
    this.sidewalkR.rotation.x = -Math.PI / 2;
    this.sidewalkL.scale.set(3.4, ROAD_LEN, 1);
    this.sidewalkR.scale.set(3.4, ROAD_LEN, 1);
    this.sidewalkL.position.set(-LANE_W * 2.15, 0.02, -ROAD_LEN * 0.35);
    this.sidewalkR.position.set(LANE_W * 2.15, 0.02, -ROAD_LEN * 0.35);
    this.curbL = new Mesh(plane, new MeshLambertMaterial({ color: 0xf4efe4, flatShading: true }));
    this.curbR = new Mesh(plane, new MeshLambertMaterial({ color: 0xf4efe4, flatShading: true }));
    this.curbL.rotation.x = -Math.PI / 2;
    this.curbR.rotation.x = -Math.PI / 2;
    this.curbL.scale.set(0.22, ROAD_LEN, 1);
    this.curbR.scale.set(0.22, ROAD_LEN, 1);
    this.curbL.position.set(-LANE_W * 1.62, 0.04, -ROAD_LEN * 0.35);
    this.curbR.position.set(LANE_W * 1.62, 0.04, -ROAD_LEN * 0.35);
    this.scene.add(this.ground, this.road, this.sidewalkL, this.sidewalkR, this.curbL, this.curbR);

    const dashGeo = new PlaneGeometry(0.16, 2.1);
    const dashMat = new MeshBasicMaterial({ color: 0xffffff });
    for (let i = 0; i < 28; i += 1) {
      const dash = new Mesh(dashGeo, dashMat);
      dash.rotation.x = -Math.PI / 2;
      dash.position.y = 0.045;
      this.dashes.push(dash);
      this.scene.add(dash);
    }

    this.sunMesh = new Mesh(new SphereGeometry(3.2, 10, 8), new MeshBasicMaterial({ color: 0xffe066 }));
    this.sunMesh.position.set(18, 16, -48);
    this.scene.add(this.sunMesh);

    this.shield = makeShieldDome();
    this.shield.visible = false;
    this.scene.add(this.shield);

    this.starterScooter = makePlayerVehicle(starterVehicle('scooter'));
    this.starterCar = makePlayerVehicle(starterVehicle('car'));
    this.starterScooter.visible = false;
    this.starterCar.visible = false;
    this.scene.add(this.starterScooter, this.starterCar);

    this.scene.fog = new Fog(0xffe7a3, 36, 96);
    this.scene.background = new Color(0x3db7ef);
  }

  static tryCreate(canvas: HTMLCanvasElement): WorldRenderer | null {
    try {
      const probe = canvas.getContext('webgl2') || canvas.getContext('webgl');
      if (!probe) return null;
      const world = new WorldRenderer(canvas);
      world.placeCamera();
      world.camera.fov = 56;
      return world;
    } catch {
      return null;
    }
  }

  placeCamera(): void {
    this.camera.position.set(0, 5.4, 6.3);
    this.camera.lookAt(0, 0.35, -2.6);
  }

  resize(width: number, height: number): void {
    this.width = width;
    this.height = height;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / Math.max(1, height);
    this.camera.updateProjectionMatrix();
  }

  projectLane(lane: number, z: number): { x: number; y: number } {
    this.tmp.set(laneToX(lane), 1.1, gameZToWorld(z));
    this.tmp.project(this.camera);
    return {
      x: (this.tmp.x * 0.5 + 0.5) * this.width,
      y: (-this.tmp.y * 0.5 + 0.5) * this.height,
    };
  }

  render(frame: WorldFrame): void {
    this.applyZone(frame.zone);
    this.syncRoad(frame);
    this.syncScenery(frame);
    this.syncEntities(frame);
    this.syncPlayer(frame);
    this.syncCamera(frame);
    this.renderer.render(this.scene, this.camera);
  }

  private applyZone(zone: ZoneDef): void {
    if (this.zoneId === zone.id) return;
    this.zoneId = zone.id;
    this.scene.background = cssColor(zone.skyTop);
    if (this.scene.fog instanceof Fog) {
      this.scene.fog.color = cssColor(zone.haze);
      this.scene.fog.near = zone.night ? 28 : 38;
      this.scene.fog.far = zone.night ? 84 : 98;
    }
    (this.ground.material as MeshLambertMaterial).color = cssColor(zone.ground);
    (this.road.material as MeshLambertMaterial).color = cssColor(zone.road);
    (this.sidewalkL.material as MeshLambertMaterial).color = cssColor(zone.groundDeep);
    (this.sidewalkR.material as MeshLambertMaterial).color = cssColor(zone.groundDeep);
    (this.curbL.material as MeshLambertMaterial).color = cssColor(zone.roadEdge);
    (this.curbR.material as MeshLambertMaterial).color = cssColor(zone.roadEdge);
    for (const dash of this.dashes) {
      (dash.material as MeshBasicMaterial).color = cssColor(zone.lane.startsWith('rgba') ? '#f8f4ea' : zone.lane);
    }
    (this.sunMesh.material as MeshBasicMaterial).color = cssColor(zone.sun);
    this.hemi.color = cssColor(zone.skyBot);
    this.hemi.groundColor = cssColor(zone.groundDeep);
    this.hemi.intensity = zone.night ? 0.55 : 1.05;
    this.sunLight.color = cssColor(zone.sun);
    this.sunLight.intensity = zone.night ? 0.35 : 0.9;
    this.ambient.intensity = zone.night ? 0.22 : 0.3;
    this.rebuildScenery(zone);
  }

  private rebuildScenery(zone: ZoneDef): void {
    for (const node of [...this.palms, ...this.buildingsL, ...this.buildingsR]) {
      this.scene.remove(node);
    }
    this.palms.length = 0;
    this.buildingsL.length = 0;
    this.buildingsR.length = 0;
    for (let i = 0; i < 10; i += 1) {
      const palmL = makePalm(zone.foliage);
      const palmR = makePalm(zone.foliage);
      this.palms.push(palmL, palmR);
      this.scene.add(palmL, palmR);
      const bL = makeBuilding(zone.building, zone.buildingDark, zone.accent, zone.window, zone.night, i + 1);
      const bR = makeBuilding(zone.building, zone.buildingDark, zone.accent, zone.window, zone.night, i + 4);
      this.buildingsL.push(bL);
      this.buildingsR.push(bR);
      this.scene.add(bL, bR);
    }
  }

  private syncRoad(frame: WorldFrame): void {
    const scroll = frame.scroll * 18;
    for (let i = 0; i < this.dashes.length; i += 1) {
      const dash = this.dashes[i];
      const lane = i < 14 ? 0.5 : 1.5;
      const slot = i % 14;
      const z = ((slot * 6.4 + scroll) % (14 * 6.4)) - 14 * 6.4 + 10;
      dash.position.set(laneToX(lane), 0.045, z);
    }
  }

  private syncScenery(frame: WorldFrame): void {
    const span = 10;
    for (let i = 0; i < span; i += 1) {
      const z = ((i / span) * ROAD_LEN + frame.scroll * 16) % ROAD_LEN;
      const worldZ = 8 - z;
      const palmL = this.palms[i * 2];
      const palmR = this.palms[i * 2 + 1];
      palmL.position.set(-LANE_W * 2.05, 0, worldZ);
      palmR.position.set(LANE_W * 2.05, 0, worldZ);
      this.buildingsL[i].position.set(-LANE_W * 3.15, 0, worldZ - 1.4);
      this.buildingsR[i].position.set(LANE_W * 3.15, 0, worldZ - 1.4);
    }
  }

  private syncEntities(frame: WorldFrame): void {
    for (const item of this.trafficPool) item.used = false;
    for (const item of this.pickupPool) item.used = false;
    for (const item of this.hazardPool) item.used = false;

    if (frame.screen === 'play' || frame.screen === 'crash') {
      for (const car of frame.traffic) {
        const key = `${car.kind}:${Math.round(car.hue)}`;
        const node = this.take(this.trafficPool, key, () => makeTrafficVehicle(car.kind, car.hue));
        node.scale.setScalar(car.kind === 'scooter' ? 1.2 : 1.08);
        node.position.set(laneToX(car.lane), 0, gameZToWorld(car.z));
        node.rotation.y = 0;
      }
      for (const pickup of frame.pickups) {
        const node = this.take(this.pickupPool, pickup.kind, () => makePickup(pickup.kind));
        const bob = Math.sin(pickup.bob) * 0.12;
        node.scale.setScalar(1.15);
        node.position.set(laneToX(pickup.lane), 0.08 + bob, gameZToWorld(pickup.z));
        const body = node.getObjectByName('body');
        if (body) body.rotation.y = pickup.bob * 0.8;
        const halo = node.getObjectByName('halo');
        if (halo) halo.scale.setScalar(1.15 + Math.sin(frame.time * 6 + pickup.bob) * 0.12);
      }
      for (const hazard of frame.hazards) {
        const node = this.take(this.hazardPool, hazard.kind, () => makeHazard(hazard.kind));
        node.position.set(laneToX(hazard.lane), 0, gameZToWorld(hazard.z));
      }
    }

    this.hideUnused(this.trafficPool);
    this.hideUnused(this.pickupPool);
    this.hideUnused(this.hazardPool);
  }

  private syncPlayer(frame: WorldFrame): void {
    const playing = frame.screen === 'play' || frame.screen === 'crash';
    const title = frame.showcase === 'title';
    const starter = frame.showcase === 'starter';
    const garage = frame.showcase === 'garage';

    this.starterScooter.visible = starter;
    this.starterCar.visible = starter;
    if (starter) {
      this.starterScooter.scale.setScalar(1.2);
      this.starterCar.scale.setScalar(1.05);
      this.starterScooter.position.set(laneToX(0.42), 0, -2.8);
      this.starterCar.position.set(laneToX(1.58), 0, -2.8);
      this.starterScooter.rotation.y = Math.sin(frame.time * 0.8) * 0.25;
      this.starterCar.rotation.y = Math.sin(frame.time * 0.8 + 1) * 0.25;
    }

    if (garage && frame.garageRide) {
      const key = rideKey(frame.garageRide);
      if (!this.garageShow || this.garageKey !== key) {
        if (this.garageShow) this.scene.remove(this.garageShow);
        this.garageShow = makePlayerVehicle(frame.garageRide);
        this.garageKey = key;
        this.scene.add(this.garageShow);
      }
      this.garageShow.visible = true;
      this.garageShow.scale.setScalar(frame.garageRide.body === 'scooter' ? 1.5 : 1.25);
      this.garageShow.position.set(0, 0, -0.2);
      this.garageShow.rotation.y = frame.time * 0.55;
    } else if (this.garageShow) {
      this.garageShow.visible = false;
    }

    const showPlayer = playing || title;
    if (showPlayer) {
      const key = rideKey(frame.ride);
      if (!this.player || this.playerKey !== key) {
        if (this.player) this.scene.remove(this.player);
        this.player = makePlayerVehicle(frame.ride);
        this.playerKey = key;
        this.scene.add(this.player);
      }
      this.player.visible = true;
      const x = playing ? laneToX(frame.playerX) : 0;
      this.player.scale.setScalar(frame.ride.body === 'scooter' ? 1.35 : 1.18);
      this.player.position.set(x, 0, playing ? 0.2 : 0.1);
      this.player.rotation.z = playing ? -frame.lean * 0.28 : Math.sin(frame.time * 1.4) * 0.08;
      this.player.rotation.y = playing ? -frame.lean * 0.12 : 0;
      if (frame.invuln > 0 && frame.invuln < 8 && Math.floor(frame.time * 16) % 2 === 0) this.player.visible = false;
      setTrailVisible(this.player, frame.turbo || frame.fever, frame.fever, 0.5 + Math.sin(frame.time * 10) * 0.5);
    } else if (this.player) {
      this.player.visible = false;
    }

    const shieldOn = playing && frame.shield > 0;
    this.shield.visible = shieldOn;
    if (shieldOn && this.player) {
      this.shield.position.set(this.player.position.x, 0.1, this.player.position.z);
      const warn = frame.shieldWarn;
      const pulse = warn ? 0.22 + Math.abs(Math.sin(frame.time * 16)) * 0.42 : 0.12 + Math.sin(frame.time * 6) * 0.05;
      const mat = this.shield.material as MeshBasicMaterial;
      mat.opacity = pulse;
      mat.color = cssColor(warn ? '#ff8fab' : '#80ffdb');
      const s = warn ? 1.05 + Math.sin(frame.time * 16) * 0.08 : 1;
      this.shield.scale.set(1.55 * s, 1.25 * s, 2.05 * s);
    }
  }

  private syncCamera(frame: WorldFrame): void {
    const playing = frame.screen === 'play' || frame.screen === 'crash';
    const targetFov = this.baseFov + (frame.turbo ? 5 : 0) + (frame.fever ? 6 : 0);
    this.camera.fov += (targetFov - this.camera.fov) * 0.12;
    this.camera.updateProjectionMatrix();

    const followX = playing ? laneToX(frame.playerX) : 0;
    const leanX = playing ? frame.lean * 0.55 : 0;
    const shakeX = frame.shake ? (Math.random() - 0.5) * 0.35 * frame.shake : 0;
    const shakeY = frame.shake ? (Math.random() - 0.5) * 0.22 * frame.shake : 0;
    const portrait = this.height >= this.width;
    const menu = !playing;
    const camY = menu ? (portrait ? 6.6 : 5.6) : portrait ? 6.35 : 5.15;
    const camZ = menu ? (portrait ? 8.6 : 7.1) : portrait ? 8.15 : 6.05;
    const lookZ = menu ? (portrait ? -4.2 : -3.4) : portrait ? -4.6 : -2.8;
    this.camPos.set(followX * 0.2 + leanX + shakeX, camY + shakeY, camZ);
    this.look.set(followX * 0.34, menu ? 0.7 : 0.45, lookZ);
    this.camera.position.lerp(this.camPos, 0.28);
    this.camera.lookAt(this.look);
  }

  private take(pool: Pooled<Group>[], key: string, factory: () => Group): Group {
    let slot = pool.find((item) => !item.used && item.key === key);
    if (!slot) {
      const node = factory();
      slot = { key, node, used: false };
      pool.push(slot);
      this.scene.add(node);
    }
    slot.used = true;
    slot.node.visible = true;
    return slot.node;
  }

  private hideUnused(pool: Pooled<Group>[]): void {
    for (const item of pool) {
      if (!item.used) item.node.visible = false;
    }
  }
}

export function laneToX(lane: number): number {
  return (lane - 1) * LANE_W;
}

export function gameZToWorld(z: number): number {
  return ((z - PLAYER_Z) / PLAYER_Z) * FAR_SPAN;
}

function rideKey(ride: VehicleDef): string {
  return `${ride.id}:${ride.body}:${ride.color}:${ride.accent}:${ride.spoiler ? 1 : 0}`;
}
