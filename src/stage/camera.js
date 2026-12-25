/** One camera for the whole scene behind the snow. The world's origin, the ground where trees stand, never moves on screen:
 *  whatever the zoom or the turn, feet stay tucked behind the snow. Units: screen heights are 720; one world unit is C-independent `unit` pixels at zoom 1. */
export const LIMIT = { zoomMin: .8, zoomMax: 2.4, pitchMin: 0, pitchMax: .24 };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export class Camera {
  constructor() { this.yaw = this.toYaw = 0; this.pitch = this.toPitch = .08; this.zoom = this.toZoom = 1; this.spin = 0; this.cx = 640; this.cy = 628; this.unit = 100; this.dist = 11; }
  place(W, y = 628) { this.cx = W / 2; this.cy = y; }
  turn(dx, dy) { this.toYaw += dx; this.toPitch = clamp(this.toPitch + dy, LIMIT.pitchMin, LIMIT.pitchMax); }
  scale(k) { this.toZoom = clamp(this.toZoom * k, LIMIT.zoomMin, LIMIT.zoomMax); }
  reset() { this.toYaw = Math.round(this.toYaw / (Math.PI * 2)) * Math.PI * 2; this.toPitch = .08; this.toZoom = 1; }
  step(dt) { const k = 1 - Math.exp(-dt * 9); this.yaw += (this.toYaw - this.yaw) * k; this.pitch += (this.toPitch - this.pitch) * k; this.zoom += (this.toZoom - this.zoom) * k; }
  /** World point to screen: x, y, and how many pixels one unit is there. */
  project(x, y, z) {
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw), C = Math.cos(this.pitch), S = Math.sin(this.pitch), X = x * c + z * s, Z = z * c - x * s, Y = y * C - Z * S, D = Z * C + y * S, k = this.unit * this.zoom * this.dist / Math.max(1, this.dist - D);
    return { x: this.cx + X * k, y: this.cy - Y * k, k, depth: D };
  }
  /** Screen point to the world, on the plane facing us at the given depth (towards us is positive). */
  unproject(sx, sy, depth = 0) {
    const k = this.unit * this.zoom * this.dist / Math.max(1, this.dist - depth), X = (sx - this.cx) / k, Y = (this.cy - sy) / k, C = Math.cos(this.pitch), S = Math.sin(this.pitch), y = Y * C + depth * S, Z = depth * C - Y * S, c = Math.cos(this.yaw), s = Math.sin(this.yaw);
    return { x: X * c - Z * s, y, z: X * s + Z * c };
  }
  /** Where the ground is hit under a screen column: used to plant trees. */
  ground(sx) { const X = (sx - this.cx) / (this.unit * this.zoom), c = Math.cos(this.yaw), s = Math.sin(this.yaw); return { x: X * c, y: 0, z: X * s }; }
}
