import { defineClientGame, Input, sfx, h, lerp, lerpAngle } from '/client/kit/index.js';
import { THREE as T, createStage, loop } from '/client/kit/three.js';
import { height, kingdoms } from '../shared/field.js';
import { figure, scenery } from './art.js';
import { hud } from './hud.js';

export default defineClientGame({
  mount(api) {
    api.ui.showHint(false);
    let stage;
    try {
      stage = createStage(api.root, { fov: 53, background: 0x9ce2fa, fog: [28, 94] });
    } catch (error) {
      if (!/WebGL context/i.test(error.message)) throw error;
      throw new Error(
        'This game needs WebGL 2. Enable graphics acceleration and restart your browser, or try another browser.',
      );
    }
    // Limit the 3D backing buffer on Retina and scaled Windows displays. Keep the HUD at native resolution.
    // Software WebGL shares CPU time with the room. Leave headroom for input and networking.
    const gl = stage.renderer.getContext();
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const software =
      !!info &&
      /swiftshader|llvmpipe|softpipe|basic render driver/i.test(
        gl.getParameter(info.UNMASKED_RENDERER_WEBGL),
      );
    const pixels = software ? 960 * 540 : 2560 * 1440;
    const resolution = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (!width || !height) return;
      const ratio = Math.min(
        window.devicePixelRatio || 1,
        software ? 1 : 2,
        Math.sqrt(pixels / (width * height)),
      );
      if (ratio !== stage.renderer.getPixelRatio()) stage.renderer.setPixelRatio(ratio);
    });
    resolution.observe(api.root);
    const { camera, scene } = stage;
    const input = new Input(api, stage.canvas, { pointerLock: false });
    const sceneryTick = scenery(stage, software),
      units = new Map(),
      sparks = [];
    let state,
      own,
      key,
      high = false,
      zoom = 0,
      anchor,
      last = 0,
      previous = '',
      launched = 0,
      done = false;
    const choose = () => state?.wave === 1 && own && !own[3] && key?.[7];
    const decree = (n) => {
      if (!api.spectating && choose()) {
        api.send('decree', n);
        sfx.play('pickup');
      }
    };
    function order(n) {
      if (api.spectating || done || !key?.[7]) return;
      if (choose()) {
        if (n < 3) decree(n + 1);
        return;
      }
      api.send('order', n);
      sfx.play('score', { pitch: n === 1 ? 0.75 : 1.18, volume: 0.55 });
    }
    const change = (next = !high) => {
      if (high === next) return;
      high = next;
      ui.showView(high);
    };
    const ui = hud(api, order, change, decree);
    function dispose(f) {
      f.tag?.remove();
      f.dispose();
    }
    function effect([kind, x, z, tx, tz]) {
      if (kind === 'launch') {
        launched = 1;
        sfx.play('jump');
        return;
      }
      if (kind === 'rescue') {
        sfx.play('pickup');
        return;
      }
      const arrow = kind === 'arrow',
        slam = kind === 'slam';
      if (slam || kind === 'fall')
        sfx.play(slam ? 'hurt' : 'hit', { volume: 0.36, pitch: slam ? 0.48 : 1.1 });
      for (let i = 0; i < (arrow ? 1 : slam ? 18 : 7); i++) {
        const mesh = new T.Mesh(
          arrow ? new T.BoxGeometry(0.055, 0.055, 0.77) : new T.OctahedronGeometry(0.14),
          new T.MeshBasicMaterial({ color: arrow ? 0x512b1e : i % 2 ? 0xffc43b : 0xfff5b8 }),
        );
        scene.add(mesh);
        sparks.push({
          mesh,
          age: 0,
          life: arrow ? 0.29 : 0.46,
          draw(t) {
            const r = (slam ? 4.6 : 1.25) * t;
            const a = arrow ? lerp(x, tx, t) : x + Math.sin(i * 2.4) * r;
            const b = arrow ? lerp(z, tz, t) : z + Math.cos(i * 2.4) * r;
            mesh.position.set(a, height(a, b) + (arrow ? 1.2 : 0.54) + Math.sin(t * Math.PI) * 1.28, b);
            if (arrow) mesh.rotation.y = Math.atan2(tx - x, tz - z);
            else mesh.scale.setScalar(1 - t);
          },
        });
      }
    }
    api.on('state', (s) => {
      state = s;
      // The relay can deliver another king's state while this client is still joining.
      own = api.spectating ? s.crowns[0] : s.crowns.find((c) => c[0] === api.me);
      key = s.units.find((u) => u[1] === own?.[1] && u[2] === 'king');
      if (!key) return;
      ui.update(s, own, key);
      for (const event of s.effects) effect(event);
      const seen = new Set();
      for (const u of s.units) {
        const [id, slot, kind, x, z] = u;
        seen.add(id);
        let f = units.get(id);
        if (!f) {
          f = figure(scene, slot, kind);
          f.x = x;
          f.z = z;
          f.air = 0;
          f.gait = 0;
          f.angle = u[6];
          units.set(id, f);
        }
        if (kind === 'king' && slot !== own[1] && !f.tag) {
          f.tag = h('div.tag', { style: { '--banner': kingdoms[slot][1] } });
          ui.panel.append(f.tag);
        } else if (slot === own[1] && f.tag) {
          f.tag.remove();
          f.tag = null;
        }
        if (f.tag) {
          const player = s.crowns.find((c) => c[1] === slot);
          f.tag.textContent = u[7] ? (api.player(player?.[0])?.name ?? kingdoms[slot][0]) : 'Rescue!';
        }
        if (f.data && u[10] && !f.data[10] && id === key[0]) sfx.play('hurt', { volume: 0.4 });
        f.data = u;
      }
      for (const [id, f] of units)
        if (!seen.has(id)) {
          dispose(f);
          units.delete(id);
        }
    });
    api.onMatchEnd((r) => {
      done = true;
      const alive = state?.units.filter((u) => u[1] >= 0 && u[2] !== 'king' && u[7]).length || 0;
      ui.result(r, alive + ' troops survived');
      sfx.play(r.text.includes('free') ? 'score' : 'die');
    });

    const projected = new T.Vector3(),
      normal = new T.Vector3(),
      axis = new T.Vector3(0, 0, 1);
    let pendingFrame;
    const stop = loop((dt, now) => {
      if (!key) {
        input.endFrame();
        return;
      }
      // A single trackpad swipe can emit many wheel events across successive frames.
      const scroll = input.consumeWheel();
      if (input.pressed('KeyV')) change();
      else if (scroll && !input.blocked) change(scroll > 0);
      if (input.pressed('KeyE') && !api.spectating) api.send('launch');
      for (let i = 0; i < 5; i++)
        if (input.pressed('Digit' + (i + 1)) || input.pressed('Numpad' + (i + 1))) order(i);
      const axes = input.axes(),
        attack = input.down('Space') || input.mouseDown() || input.pressed('Space') || input.clicked();
      const signature = [axes.x, axes.z, attack].join(',');
      if (!api.spectating && !done && (signature !== previous || now - last > 0.12)) {
        api.send('input', { x: axes.x, z: -axes.z, attack });
        last = now;
        previous = signature;
      }
      input.endFrame();
      const t = 1 - Math.exp(-dt * 18);
      for (const f of units.values()) {
        const [, slot, kind, x, z, air, a, hp, , swing, hurt, wind] = f.data;
        const run = Math.hypot(f.x - x, f.z - z) > 0.085 && hp && air < 0.01;
        f.gait = run ? f.gait + dt * 14 : 0;
        f.x = lerp(f.x, x, t);
        f.z = lerp(f.z, z, t);
        f.air = lerp(f.air, air, t);
        f.angle = lerpAngle(f.angle, a, t);
        const y = height(f.x, f.z);
        f.root.position.set(f.x, y + f.air, f.z);
        f.root.rotation.y = f.angle;
        f.body.position.y = (kind === 'boss' ? 0.55 : 0) + Math.abs(Math.sin(f.gait)) * 0.115;
        f.body.rotation.z = f.air > 0.15 ? Math.sin(now * 12) * 0.69 : Math.sin(f.gait) * 0.048;
        f.body.rotation.x = wind ? 0.29 : 0;
        f.body.visible = hp > 0;
        if (f.loot) {
          f.loot.visible = !hp;
          f.loot.rotation.y = now;
        }
        normal
          .set(
            height(f.x - 0.2, f.z) - height(f.x + 0.2, f.z),
            0.4,
            height(f.x, f.z - 0.2) - height(f.x, f.z + 0.2),
          )
          .normalize();
        f.shadow.quaternion.setFromUnitVectors(axis, normal);
        f.shadow.position.set(f.x, y + 0.065, f.z);
        f.shadow.scale.setScalar((kind === 'boss' ? 1.86 : 1) / (1 + f.air * 0.13));
        if (f.mark) {
          f.mark.visible = slot === own[1];
          f.mark.quaternion.copy(f.shadow.quaternion);
          f.mark.position.set(f.x, y + 0.077, f.z);
        }
        if (f.warning) {
          f.warning.visible = !!wind;
          f.warning.position.set(f.x, y + 0.19, f.z);
        }
        f.suit.material = hurt ? f.hit : f.base;
        f.weapon.rotation.x = lerp(f.weapon.rotation.x, swing ? -1.68 : -0.23, t);
        f.feet.forEach((foot, i) => {
          foot.rotation.x = (i ? 1 : -1) * Math.sin(f.gait) * 0.79;
        });
      }
      for (let i = sparks.length - 1; i >= 0; i--) {
        const p = sparks[i];
        p.age += dt;
        if (p.age >= p.life) {
          scene.remove(p.mesh);
          p.mesh.geometry.dispose();
          p.mesh.material.dispose();
          sparks.splice(i, 1);
        } else p.draw(p.age / p.life);
      }
      const self = units.get(key[0]);
      if (!self) return;
      const target = new T.Vector3(self.x, height(self.x, self.z) + self.air * 0.72, self.z);
      if (!anchor) anchor = target.clone();
      anchor.lerp(target, 1 - Math.exp(-dt * 12));
      zoom = lerp(zoom, high ? 1 : 0, 1 - Math.exp(-dt * 6));
      const { x, y, z } = anchor;
      camera.position.set(x, y + 5.95 + zoom * 14, z + 13.45 - zoom * 2.85);
      camera.lookAt(x, y + 0.88, z - 2.35 + zoom);
      camera.updateMatrixWorld();
      for (const f of units.values())
        if (f.tag) {
          projected.copy(f.root.position);
          projected.y += f.data[7] ? 3.24 : 1.2;
          projected.project(camera);
          f.tag.hidden = projected.z > 1 || Math.abs(projected.x) > 1 || projected.y > 0.75;
          f.tag.style.transform =
            'translate(' +
            ((projected.x + 1) * stage.canvas.clientWidth) / 2 +
            'px,' +
            ((1 - projected.y) * stage.canvas.clientHeight) / 2 +
            'px)';
        }
      launched = Math.max(0, launched - dt * 1.55);
      sceneryTick(now, Math.sin(launched * Math.PI));
      // Keep processing controls while the software renderer finishes the last frame.
      if (pendingFrame) {
        if (gl.clientWaitSync(pendingFrame, 0, 0) === gl.TIMEOUT_EXPIRED) return;
        gl.deleteSync(pendingFrame);
      }
      stage.render();
      if (software) pendingFrame = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    });
    return {
      destroy() {
        stop();
        if (pendingFrame) gl.deleteSync(pendingFrame);
        resolution.disconnect();
        input.destroy();
        for (const f of units.values()) dispose(f);
        for (const p of sparks) p.mesh.material.dispose();
        ui.panel.remove();
        stage.destroy();
      },
    };
  },
});
