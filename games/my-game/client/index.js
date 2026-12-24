import { armies } from '../shared/armies.js';
import { adventureBounds, skirmishBounds } from '../shared/adventure.js';
import { ragdoll } from './ragdoll.js';
import { defineClientGame, Input, sfx, h, lerp, lerpAngle } from '/client/kit/index.js';
import { THREE as T, loop } from '/client/kit/three.js';
import { landingPoint, radius } from '../shared/companies.js';
import { height, kingdoms } from '../shared/field.js';
import { battlefield, figure, scenery, spell } from './art.js';
import { movementPreview } from './motion.js';
import { display } from './display.js';
import { hud } from './hud.js';

export default defineClientGame({
  mount(api) {
    api.ui.showHint(false);
    const stage = display(api.root, (...stats) => ui.performance(...stats));
    const software = stage.software;
    const gl = stage.canvas.getContext('webgl2');
    const { camera, scene } = stage;
    const input = new Input(api, stage.canvas, { pointerLock: false });
    const adventure = api.settings.journey !== 'skirmish';
    const bounds = adventure ? adventureBounds : skirmishBounds;
    const sceneryTick = scenery(stage, software, adventure),
      units = new Map(),
      sparks = [];
    const bodies = [];
    const props = battlefield(scene);
    const preview = movementPreview(bounds);
    let received = 0;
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
    let hoverUntil = 0,
      pendingThrow = null;
    const choose = () => state?.wave === 1 && own && !own[3] && key?.[7];
    const decree = (n) => {
      if (!api.spectating && choose()) {
        api.send('decree', n);
        sfx.play('pickup');
      }
    };
    const change = (next = !high) => {
      if (high === next) return;
      high = next;
      ui.showView(high);
    };
    function command(type, data = 0) {
      if (api.spectating || done || !key?.[7] || choose()) return;
      hoverUntil = 0;
      pendingThrow = type === 'throw' ? { point: data, until: performance.now() + 550 } : null;
      api.send(type, data);
    }
    const ui = hud(api, change, decree, stage.toggle, command);
    function dispose(f) {
      f.tag?.remove();
      f.dispose();
    }
    function effect([kind, x, z, tx, tz, vx, vz]) {
      if (kind === 'launch') {
        launched = 1;
        sfx.play('jump');
        return;
      }
      if (kind === 'rescue') {
        sfx.play('pickup');
        return;
      }
      const projectile = kind === 'bread' || kind === 'fire';
      if (projectile || kind === 'heal') {
        const mesh = spell(scene, kind);
        const life = kind === 'fire' ? 0.28 : 0.42;
        sparks.push({
          mesh,
          age: 0,
          life,
          draw(t) {
            const a = projectile ? lerp(x, tx, t) : x,
              b = projectile ? lerp(z, tz, t) : z;
            mesh.position.set(
              a,
              height(a, b) +
                (projectile ? 1.4 + Math.sin(t * Math.PI) * (kind === 'bread' ? 2 : 0.65) : 2 + t * 1.5),
              b,
            );
            if (projectile) mesh.rotation.z = t * 6;
            else mesh.scale.setScalar(1 - t * 0.6);
          },
        });
        return;
      }
      const slam = kind === 'slam' || kind === 'blast';
      if (kind === 'fall') {
        const f = units.get(tz);
        if (f && f.data[2] !== 'king' && f.data[2] !== 'boss') {
          units.delete(tz);
          if (bodies.length >= 10) dispose(bodies.shift().f);
          bodies.push({ f, advance: ragdoll(f, vx, vz) });
        }
      }
      if (slam || kind === 'fall')
        sfx.play(slam ? 'hurt' : 'hit', { volume: 0.36, pitch: slam ? 0.48 : 1.1 });
      for (let i = 0; i < (slam ? 18 : 7); i++) {
        const mesh = new T.Mesh(
          new T.OctahedronGeometry(0.14),
          new T.MeshBasicMaterial({ color: i % 2 ? 0xffc43b : 0xfff5b8 }),
        );
        scene.add(mesh);
        sparks.push({
          mesh,
          age: 0,
          life: 0.46,
          draw(t) {
            const r = (slam ? tx || 3.15 : 1.25) * t;
            const a = x + Math.sin(i * 2.4) * r;
            const b = z + Math.cos(i * 2.4) * r;
            mesh.position.set(a, height(a, b) + 0.54 + Math.sin(t * Math.PI) * 1.28, b);
            mesh.scale.setScalar(1 - t);
          },
        });
      }
    }
    api.on('state', (s) => {
      received = performance.now();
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
          f = figure(scene, slot, kind, kind === 'baron' && z < -150, u[12], u[13]);
          f.x = x;
          f.z = z;
          f.air = 0;
          f.gait = 0;
          f.angle = u[6];
          units.set(id, f);
        }
        if ((u[12] || (kind === 'king' && slot !== own[1])) && !f.tag) {
          f.tag = h('div.tag', { style: { '--banner': u[12] ? armies[u[12]].color : kingdoms[slot][1] } });
          ui.panel.append(f.tag);
        } else if (slot === own[1] && f.tag) {
          f.tag.remove();
          f.tag = null;
        }
        if (f.tag) {
          const player = s.crowns.find((c) => c[1] === slot);
          const label = u[12]
            ? armies[u[12]].leader
            : u[7]
              ? (api.player(player?.[0])?.name ?? kingdoms[slot][0])
              : 'Rescue!';
          if (f.tag.textContent !== label) f.tag.textContent = label;
        }
        if (f.data && u[10] && !f.data[10] && id === key[0]) sfx.play('hurt', { volume: 0.4 });
        if (kind === 'jester' && u[9] && !f.data?.[9]) f.flip = 0.36;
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

    // Send movement edges between draws. Keep the original heartbeat while held.
    function sendControls(time) {
      if (!key || api.spectating || done) return;
      const { x, z } = input.axes();
      const attack = input.down('Space') || input.mouseDown() || input.pressed('Space') || input.clicked();
      const signature = [x, z, attack].join(',');
      if (signature === previous && time - last <= 120) return;
      api.send('input', { x, z: -z, attack });
      preview.set(x, -z, time);
      previous = signature;
      last = time;
    }
    const controls = new AbortController();
    function updateControls(event) {
      if (!event.repeat) sendControls(performance.now());
    }
    for (const event of ['keydown', 'keyup', 'blur', 'mouseup']) {
      window.addEventListener(event, updateControls, { signal: controls.signal });
    }
    stage.canvas.addEventListener('mousedown', updateControls, { signal: controls.signal });

    // Intersect the cursor ray with the same height field used for walking.
    const ray = new T.Raycaster(),
      cursor = new T.Vector2(0, 0.1),
      hit = new T.Vector3();

    const pointer = (e) => {
      hoverUntil = performance.now() + 3000;
      const rect = stage.canvas.getBoundingClientRect();
      cursor.set(
        (2 * (e.clientX - rect.left)) / rect.width - 1,
        1 - (2 * (e.clientY - rect.top)) / rect.height,
      );
    };
    function aimAtCursor(self) {
      ray.setFromCamera(cursor, camera);
      for (let d = 0; d <= 75; d += 0.15) {
        ray.ray.at(d, hit);
        if (hit.y <= height(hit.x, hit.z)) break;
      }
      return landingPoint(self, hit, bounds);
    }
    function toss() {
      const self = key && units.get(key[0]);
      if (input.blocked || !self || ui.bookOpen || own[5].flying) return;
      hoverUntil = 0;
      command('throw', aimAtCursor(self));
    }
    function drawAim(self, time) {
      const flag = own[5];
      const enabled = !api.spectating && !done && key[7] && !choose() && !input.blocked && !ui.bookOpen;
      const armed = time < hoverUntil || (aiming !== null && time - aiming >= 300);
      // Keep the marker still between releasing the throw and receiving its server position.
      if (pendingThrow && (flag.flying || time >= pendingThrow.until)) pendingThrow = null;
      const aim = enabled ? flag.target || pendingThrow?.point || (armed ? aimAtCursor(self) : null) : null;
      if (!aim) {
        ui.showAim(null);
        return null;
      }
      projected.set(aim.x, Math.max(-0.58, height(aim.x, aim.z)), aim.z).project(camera);
      let foes = 0;
      for (const u of state.units) {
        if (u[1] < 0 && u[7] && Math.hypot(u[3] - aim.x, u[4] - aim.z) <= radius[1]) foes++;
      }
      ui.showAim(
        { x: ((projected.x + 1) * stage.width) / 2, y: ((1 - projected.y) * stage.height) / 2 },
        foes,
        flag.flying || !!pendingThrow,
        aiming !== null,
      );
      return aim;
    }
    const opts = { signal: controls.signal };
    stage.canvas.addEventListener('pointermove', pointer, opts);
    stage.canvas.addEventListener(
      'pointerleave',
      () => {
        hoverUntil = 0;
      },
      opts,
    );
    stage.canvas.addEventListener(
      'mousedown',
      (e) => {
        if (e.button === 2) {
          pointer(e);
          toss();
        }
      },
      opts,
    );
    let aiming = null;
    window.addEventListener(
      'keydown',
      (e) => {
        if (e.code === 'KeyQ' && !e.repeat && !input.blocked) aiming = performance.now();
      },
      opts,
    );
    window.addEventListener(
      'keyup',
      (e) => {
        if (e.code !== 'KeyQ' || aiming === null) return;
        if (!input.blocked) {
          if (performance.now() - aiming >= 300) toss();
          else command('plant');
        }
        aiming = null;
      },
      opts,
    );
    window.addEventListener(
      'blur',
      () => {
        aiming = null;
        hoverUntil = 0;
      },
      opts,
    );
    const projected = new T.Vector3(),
      normal = new T.Vector3(),
      axis = new T.Vector3(0, 0, 1);
    let pendingFrame;
    const stop = loop((dt, now) => {
      if (!key) {
        input.endFrame();
        return;
      }
      stage.sample(performance.now());
      if (input.pressed('KeyF')) stage.toggle();
      // A single trackpad swipe can emit many wheel events across successive frames.
      const scroll = input.consumeWheel();
      if (input.pressed('KeyV')) change();
      else if (scroll && !input.blocked) change(scroll > 0);
      if (input.pressed('KeyE') && !api.spectating) api.send('launch');
      if (input.pressed('KeyG')) ui.toggleMap();
      if (input.pressed('KeyM')) ui.toggleBook();
      if (input.pressed('KeyR')) command('recall');
      const time = performance.now();
      sendControls(time);
      input.endFrame();
      const t = 1 - Math.exp(-dt * 18);
      for (const f of units.values()) {
        const [, slot, kind, x, z, air, a, hp, , swing, hurt, wind] = f.data;
        const run = Math.hypot(f.x - x, f.z - z) > 0.085 && hp && air < 0.01;
        f.gait = run ? f.gait + dt * 14 : 0;
        if (f.data === key && !api.spectating && hp && !air && !done) {
          const next = preview.predict(x, z, time, received, api.rtt());
          const follow = 1 - Math.exp(-dt * 40);
          f.x = lerp(f.x, next.x, follow);
          f.z = lerp(f.z, next.z, follow);
        } else {
          f.x = lerp(f.x, x, t);
          f.z = lerp(f.z, z, t);
        }
        f.air = lerp(f.air, air, t);
        f.angle = lerpAngle(f.angle, a, t);
        const y = height(f.x, f.z);
        f.root.position.set(f.x, y + f.air, f.z);
        f.root.rotation.y = f.angle;
        f.body.position.y = (kind === 'boss' ? 0.55 : 0) + Math.abs(Math.sin(f.gait)) * 0.115;
        f.body.rotation.z =
          f.air > 0.15
            ? Math.sin(now * 12) * 0.69
            : f.data[12]
              ? 0.14 * Math.sin(now * 8)
              : Math.sin(f.gait) * 0.048;
        f.body.rotation.x = wind ? 0.29 : 0;
        // Spin around the torso during the host's launch arc, then settle upright.
        if (air > 0 && !f.tumble) {
          f.tumble = { age: 0, sign: f.data[0] % 2 ? 1 : -1 };
          f.flip = 0;
        }
        if (f.tumble) {
          const spin = f.tumble;
          spin.age += dt;
          if (air > 0) spin.angle = spin.age * 10 * spin.sign;
          else spin.angle = Math.atan2(Math.sin(spin.angle), Math.cos(spin.angle)) * Math.exp(-dt * 17);
          f.body.rotation.x = spin.angle;
          f.body.rotation.z = 0.32 * Math.sin(spin.angle);
          f.body.position.y += 0.75 * (1 - Math.cos(spin.angle));
          f.body.position.z = -0.75 * Math.sin(spin.angle);
          if (!air && Math.abs(spin.angle) < 0.035) {
            f.tumble = null;
            f.body.position.z = 0;
          }
        } else if (f.flip > 0) {
          f.flip = Math.max(0, f.flip - dt);
          const phase = 1 - f.flip / 0.36;
          f.body.rotation.x = -phase * Math.PI * 2;
          f.body.position.y += Math.sin(Math.PI * phase) * 2.2;
        }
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
          f.warning.position.set(f.x, Math.max(-0.55, y) + 0.19, f.z);
        }
        f.suit.material = hurt ? f.hit : f.base;
        f.weapon.rotation.x = lerp(
          f.weapon.rotation.x,
          f.tumble ? Math.sin(f.tumble.age * 17) * 1.7 : wind ? 1.05 : swing ? -1.68 : -0.23,
          t,
        );
        f.feet.forEach((foot, i) => {
          foot.rotation.x =
            (i ? 1 : -1) * (f.tumble ? Math.sin(f.tumble.age * 21) * 1.55 : Math.sin(f.gait) * 0.79);
        });
      }
      for (let i = bodies.length - 1; i >= 0; i--) {
        if (bodies[i].advance(dt)) {
          dispose(bodies[i].f);
          bodies.splice(i, 1);
        }
      }
      for (let i = sparks.length - 1; i >= 0; i--) {
        const p = sparks[i];
        p.age += dt;
        if (p.age >= p.life) {
          scene.remove(p.mesh);
          p.mesh.geometry.dispose();
          if (!p.mesh.material.vertexColors) p.mesh.material.dispose();
          sparks.splice(i, 1);
        } else p.draw(p.age / p.life);
      }
      const self = units.get(key[0]);
      if (!self) return;
      const target = new T.Vector3(self.x, height(self.x, self.z) + self.air * 0.72, self.z);
      if (!anchor) anchor = target.clone();
      anchor.lerp(target, 1 - Math.exp(-dt * 24));
      zoom = lerp(zoom, high ? 1 : 0, 1 - Math.exp(-dt * 6));
      const { x, y, z } = anchor;
      camera.position.set(x, y + 5.95 + zoom * 14, z + 13.45 - zoom * 2.85);
      camera.lookAt(x, y + 0.88, z - 2.35 + zoom);
      camera.updateMatrixWorld();
      for (const f of units.values())
        if (f.tag) {
          projected.copy(f.root.position);
          projected.y += f.data[12] ? 4.55 : f.data[7] ? 3.24 : 1.2;
          projected.project(camera);
          f.tag.hidden =
            (f.data[12] && !state.world?.armies.some((g) => g.leader === f.data[0])) ||
            projected.z > 1 ||
            Math.abs(projected.x) > 1 ||
            projected.y > 0.75;
          f.tag.style.transform =
            'translate(' +
            ((projected.x + 1) * stage.width) / 2 +
            'px,' +
            ((1 - projected.y) * stage.height) / 2 +
            'px)';
        }
      launched = Math.max(0, launched - dt * 1.55);
      sceneryTick(now, Math.sin(launched * Math.PI), self, state);
      // Keep processing controls while the software renderer finishes the last frame.
      if (pendingFrame) {
        if (gl.clientWaitSync(pendingFrame, 0, 0) === gl.TIMEOUT_EXPIRED) return;
        gl.deleteSync(pendingFrame);
      }
      props(state, own, units, now, drawAim(self, time));
      stage.render();
      if (software) pendingFrame = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    });
    return {
      destroy() {
        stop();
        if (pendingFrame) gl.deleteSync(pendingFrame);
        controls.abort();
        input.destroy();
        for (const f of units.values()) dispose(f);
        for (const { f } of bodies) dispose(f);

        ui.panel.remove();
        stage.destroy();
      },
    };
  },
});
