var { createScript, Vec2 } = pc;

/**
 * Utility function for both touch and gamepad handling of deadzones. Takes a 2-axis joystick
 * position in the range -1 to 1 and applies an upper and lower radial deadzone, remapping values in
 * the legal range from 0 to 1.
 *
 * @param {Vec2} pos - The joystick position.
 * @param {Vec2} remappedPos - The remapped joystick position.
 * @param {number} deadZoneLow - The lower dead zone.
 * @param {number} deadZoneHigh - The upper dead zone.
 */
function applyRadialDeadZone(pos, remappedPos, deadZoneLow, deadZoneHigh) {
    const magnitude = pos.length();

    if (magnitude > deadZoneLow) {
        const legalRange = 1 - deadZoneHigh - deadZoneLow;
        const normalizedMag = Math.min(1, (magnitude - deadZoneLow) / legalRange);
        remappedPos.copy(pos).scale(normalizedMag / magnitude);
    } else {
        remappedPos.set(0, 0);
    }
}

class DesktopInput {
    /**
     * @type {HTMLCanvasElement}
     * @private
     */
    _canvas;

    /**
     * @type {boolean}
     * @private
     */
    _enabled = true;

    /**
     * @type {AppBase}
     */
    app;

    /**
     * @param {AppBase} app - The application.
     */
    constructor(app) {
        this.app = app;
        this._canvas = app.graphicsDevice.canvas;

        this._leftShiftDown = false;
        this._rightShiftDown = false;

        this._onKeyDown = this._onKeyDown.bind(this);
        this._onKeyUp = this._onKeyUp.bind(this);
        this._onBlur = this._onBlur.bind(this);
        this._onMouseDown = this._onMouseDown.bind(this);
        this._onMouseMove = this._onMouseMove.bind(this);

        this._wasLocked = false;

        this.enabled = true;

        // Keyboard look speed (pixels-equivalent per second sent to p2:mouse_sens)
        this.p2TurnSpeed = 800;
    }

    set enabled(val) {
        this._enabled = val;

        if (val) {
            window.addEventListener('keydown', this._onKeyDown);
            window.addEventListener('keyup', this._onKeyUp);
            window.addEventListener('blur', this._onBlur);
            window.addEventListener('mousedown', this._onMouseDown);
            window.addEventListener('mousemove', this._onMouseMove);
        } else {
            window.removeEventListener('keydown', this._onKeyDown);
            window.removeEventListener('keyup', this._onKeyUp);
            window.removeEventListener('blur', this._onBlur);
            window.removeEventListener('mousedown', this._onMouseDown);
            window.removeEventListener('mousemove', this._onMouseMove);

            if (document.pointerLockElement === this._canvas && document.exitPointerLock) {
                document.exitPointerLock();
            }

            this._leftShiftDown = false;
            this._rightShiftDown = false;
            this._wasLocked = false;
            this._resetInputs();
        }
    }

    get enabled() {
        return this._enabled;
    }

    /**
     * Call this from your script's update(dt) for smooth keyboard looking & movement.
     * @param {number} dt
     */
    update(dt) {
        if (!this._enabled) {
            return;
        }

        const isLocked = document.pointerLockElement === this._canvas;

        if (!isLocked) {
            if (this._wasLocked) {
                this._wasLocked = false;
                this._resetInputs();
            }
            return;
        }

        this._wasLocked = true;
        this._handleKey(dt);
    }

    _resetInputs() {
        this._leftShiftDown = false;
        this._rightShiftDown = false;

        this.app.fire('p1:forward', 0);
        this.app.fire('p1:backward', 0);
        this.app.fire('p1:left', 0);
        this.app.fire('p1:right', 0);
        this.app.fire('p1:sprint', 0);

        this.app.fire('p2:forward', 0);
        this.app.fire('p2:backward', 0);
        this.app.fire('p2:left', 0);
        this.app.fire('p2:right', 0);
        this.app.fire('p2:sprint', 0);
    }

    
    _handleKey(dt) {
        var kb = this.app.keyboard;

        // ----------------------------------------------------
        // 🔴 PLAYER 1 SYSTEM: WASD and Mouse
        // ----------------------------------------------------
        this.app.fire('p1:forward', kb.isPressed(pc.KEY_W) ? 1 : 0);
        this.app.fire('p1:backward', kb.isPressed(pc.KEY_S) ? 1 : 0);
        this.app.fire('p1:left', kb.isPressed(pc.KEY_A) ? 1 : 0);
        this.app.fire('p1:right', kb.isPressed(pc.KEY_D) ? 1 : 0);
        this.app.fire('p1:sprint', this._leftShiftDown ? 1 : 0);

        // ----------------------------------------------------
        // 🔵 PLAYER 2 SYSTEM: IJKL and ArrowKeys for Yaw movement
        // ----------------------------------------------------
        this.app.fire('p2:forward', kb.isPressed(pc.KEY_I) ? 1 : 0);
        this.app.fire('p2:backward', kb.isPressed(pc.KEY_K) ? 1 : 0);
        this.app.fire('p2:left', kb.isPressed(pc.KEY_J) ? 1 : 0);
        this.app.fire('p2:right', kb.isPressed(pc.KEY_L) ? 1 : 0);
        this.app.fire('p2:sprint', this._rightShiftDown ? 1 : 0);

        let lookX = 0;
        let lookY = 0;

        if (kb.isPressed(pc.KEY_LEFT)) lookX -= 1;
        if (kb.isPressed(pc.KEY_RIGHT)) lookX += 1;
        if (kb.isPressed(pc.KEY_UP)) lookY -= 1;
        if (kb.isPressed(pc.KEY_DOWN)) lookY += 1;

        if (lookX !== 0 || lookY !== 0) {
            const dx = lookX * this.p2TurnSpeed * dt;
            const dy = lookY * this.p2TurnSpeed * dt;
            this.app.fire('p2:mouse_sens', dx, dy);
        }
    }

    /**
     * @param {KeyboardEvent} e - The keyboard event.
     * @private
     */
    _onKeyDown(e) {
        var kb = this.app.keyboard;
        if (document.pointerLockElement !== this._canvas) {
            return;
        }

        if (e.repeat) {
            return;
        }

        if (e.code === 'ShiftLeft') {
            this._leftShiftDown = true;
        } else if (e.code === 'ShiftRight') {
            this._rightShiftDown = true;
        }

        // Block common browser shortcuts & arrow scrolling while playing
        const isModifierCombo = e.ctrlKey || e.metaKey || e.altKey;
        const isBrowserShortcutKey =
            e.code === 'ArrowUp' ||
            e.code === 'ArrowDown' ||
            e.code === 'ArrowLeft' ||
            e.code === 'ArrowRight' ||
            e.code === 'Tab' ||
            e.code === 'F5' ||
            e.code === 'F11' ||
            e.code === 'F12';

        if (isModifierCombo || isBrowserShortcutKey) {
            e.preventDefault();
        }

        // ----------------------------------------------------
        // 🔴 PLAYER 1 Actions
        // ----------------------------------------------------
        if (e.code === 'Space') this.app.fire('p1:jump', true);
        if (e.code === 'KeyE') this.app.fire('p1:interact');
        if (e.code === 'KeyQ') this.app.fire('p1:drop');
        if (e.code === 'KeyR') this.app.fire('p1:throwItem');

        // ----------------------------------------------------
        // 🔵 PLAYER 2 Actions
        // ----------------------------------------------------
        if (e.code === 'Enter') this.app.fire('p2:jump', true);
        if (e.code === 'KeyO') this.app.fire('p2:interact');
        if (e.code === 'KeyU') this.app.fire('p2:drop');
        if (e.code === 'KeyP') this.app.fire('p2:throwItem');
    }

    /**
     * @param {KeyboardEvent} e - The keyboard event.
     * @private
     */
    _onKeyUp(e) {
        if (e.code === 'ShiftLeft') {
            this._leftShiftDown = false;
        } else if (e.code === 'ShiftRight') {
            this._rightShiftDown = false;
        }
    }

    _onBlur() {
        this._leftShiftDown = false;
        this._rightShiftDown = false;
        this._wasLocked = false;
        this._resetInputs();
    }

    _onMouseDown(e) {
        if (document.pointerLockElement !== this._canvas) {
            this._canvas.requestPointerLock();
        }
    }

    /**
     * @param {MouseEvent} e - The mouse event.
     * @private
     */
    _onMouseMove(e) {
        if (document.pointerLockElement !== this._canvas) {
            return;
        }

        const movementX = e.movementX || e.mozMovementX || e.webkitMovementX || 0;
        const movementY = e.movementY || e.mozMovementY || e.webkitMovementY || 0;

        this.app.fire('p1:mouse_sens', movementX, movementY);
    }

    destroy() {
        this.enabled = false;
    }
}

class MobileInput {
    /**
     * @type {GraphicsDevice}
     * @private
     */
    _device;

    /**
     * @type {HTMLCanvasElement}
     * @private
     */
    _canvas;

    /**
     * @type {boolean}
     * @private
     */
    _enabled = true;

    /**
     * @type {number}
     * @private
     */
    _lastRightTap = 0;

    /**
     * @type {number}
     * @private
     */
    _jumpTimeout;

    /**
     * @type {Vec2}
     * @private
     */
    _remappedPos = new Vec2();

    /**
     * @type {{ identifier: number, center: Vec2; pos: Vec2 }}
     * @private
     */
    _leftStick = {
        identifier: -1,
        center: new Vec2(),
        pos: new Vec2()
    };

    /**
     * @type {{ identifier: number, center: Vec2; pos: Vec2 }}
     * @private
     */
    _rightStick = {
        identifier: -1,
        center: new Vec2(),
        pos: new Vec2()
    };

    /**
     * @type {AppBase}
     */
    app;

    /**
     * @type {number}
     */
    deadZone = 0.3;

    /**
     * @type {number}
     */
    turnSpeed = 30;

    /**
     * @type {number}
     */
    radius = 50;

    /**
     * @type {number}
     */
    _doubleTapInterval = 300;

    /**
     * @param {AppBase} app - The application.
     */
    constructor(app) {
        this.app = app;
        this._device = app.graphicsDevice;
        this._canvas = app.graphicsDevice.canvas;

        this._onTouchStart = this._onTouchStart.bind(this);
        this._onTouchMove = this._onTouchMove.bind(this);
        this._onTouchEnd = this._onTouchEnd.bind(this);

        this.enabled = true;
    }

    set enabled(val) {
        this._enabled = val;
        if (val) {
            this._canvas.addEventListener('touchstart', this._onTouchStart, false);
            this._canvas.addEventListener('touchmove', this._onTouchMove, false);
            this._canvas.addEventListener('touchend', this._onTouchEnd, false);
        } else {
            this._canvas.removeEventListener('touchstart', this._onTouchStart, false);
            this._canvas.removeEventListener('touchmove', this._onTouchMove, false);
            this._canvas.removeEventListener('touchend', this._onTouchEnd, false);
        }
    }

    get enabled() {
        return this._enabled;
    }

    /**
     * @private
     * @param {TouchEvent} e - The touch event.
     */
    _onTouchStart(e) {
        e.preventDefault();

        const xFactor = this._device.width / this._canvas.clientWidth;
        const yFactor = this._device.height / this._canvas.clientHeight;

        const touches = e.changedTouches;
        for (let i = 0; i < touches.length; i++) {
            const touch = touches[i];

            if (touch.pageX <= this._canvas.clientWidth / 2 && this._leftStick.identifier === -1) {
                // If the user touches the left half of the screen, create a left virtual joystick...
                this._leftStick.identifier = touch.identifier;
                this._leftStick.center.set(touch.pageX, touch.pageY);
                this._leftStick.pos.set(0, 0);
                this.app.fire('leftjoystick:enable', touch.pageX * xFactor, touch.pageY * yFactor);
            } else if (touch.pageX > this._canvas.clientWidth / 2 && this._rightStick.identifier === -1) {
                // ...otherwise create a right virtual joystick
                this._rightStick.identifier = touch.identifier;
                this._rightStick.center.set(touch.pageX, touch.pageY);
                this._rightStick.pos.set(0, 0);
                this.app.fire('rightjoystick:enable', touch.pageX * xFactor, touch.pageY * yFactor);

                // See how long since the last tap of the right virtual joystick to detect a double tap (jump)
                const now = Date.now();
                if (now - this._lastRightTap < this._doubleTapInterval) {
                    if (this._jumpTimeout) {
                        clearTimeout(this._jumpTimeout);
                    }
                    this.app.fire(`${playerId}:jump`, true);
                    this._jumpTimeout = setTimeout(() => this.app.fire(`${playerId}:jump`, false), 50);
                }
                this._lastRightTap = now;
            }
        }
    }

    /**
     * @private
     * @param {TouchEvent} e - The touch event.
     */
    _onTouchMove(e) {
        e.preventDefault();

        const xFactor = this._device.width / this._canvas.clientWidth;
        const yFactor = this._device.height / this._canvas.clientHeight;

        const touches = e.changedTouches;
        for (let i = 0; i < touches.length; i++) {
            const touch = touches[i];

            // Update the current positions of the two virtual joysticks
            if (touch.identifier === this._leftStick.identifier) {
                this._leftStick.pos.set(touch.pageX, touch.pageY);
                this._leftStick.pos.sub(this._leftStick.center);
                this._leftStick.pos.scale(1 / this.radius);
                this.app.fire('leftjoystick:move', touch.pageX * xFactor, touch.pageY * yFactor);
            } else if (touch.identifier === this._rightStick.identifier) {
                this._rightStick.pos.set(touch.pageX, touch.pageY);
                this._rightStick.pos.sub(this._rightStick.center);
                this._rightStick.pos.scale(1 / this.radius);
                this.app.fire('rightjoystick:move', touch.pageX * xFactor, touch.pageY * yFactor);
            }
        }
    }

    /**
     * @private
     * @param {TouchEvent} e - The touch event.
     */
    _onTouchEnd(e) {
        e.preventDefault();

        var touches = e.changedTouches;
        for (var i = 0; i < touches.length; i++) {
            var touch = touches[i];

            // If this touch is one of the sticks, get rid of it...
            if (touch.identifier === this._leftStick.identifier) {
                this._leftStick.identifier = -1;
                this.app.fire('cc:move:forward', 0);
                this.app.fire('cc:move:backward', 0);
                this.app.fire('cc:move:left', 0);
                this.app.fire('cc:move:right', 0);
                this.app.fire('leftjoystick:disable');
            } else if (touch.identifier === this._rightStick.identifier) {
                this._rightStick.identifier = -1;
                this.app.fire('rightjoystick:disable');
            }
        }
    }

    /**
     * @param {number} dt - The delta time.
     */
    update(dt) {
        // Moving
        if (this._leftStick.identifier !== -1) {
            // Apply a lower radial dead zone. We don't need an upper zone like with a real joypad
            applyRadialDeadZone(this._leftStick.pos, this._remappedPos, this.deadZone, 0);

            const forward = -this._remappedPos.y;
            if (this._lastForward !== forward) {
                if (forward > 0) {
                    this.app.fire('cc:move:forward', Math.abs(forward));
                    this.app.fire('cc:move:backward', 0);
                }
                if (forward < 0) {
                    this.app.fire('cc:move:forward', 0);
                    this.app.fire('cc:move:backward', Math.abs(forward));
                }
                if (forward === 0) {
                    this.app.fire('cc:move:forward', 0);
                    this.app.fire('cc:move:backward', 0);
                }
                this._lastForward = forward;
            }

            const strafe = this._remappedPos.x;
            if (this._lastStrafe !== strafe) {
                if (strafe > 0) {
                    this.app.fire('cc:move:left', 0);
                    this.app.fire('cc:move:right', Math.abs(strafe));
                }
                if (strafe < 0) {
                    this.app.fire('cc:move:left', Math.abs(strafe));
                    this.app.fire('cc:move:right', 0);
                }
                if (strafe === 0) {
                    this.app.fire('cc:move:left', 0);
                    this.app.fire('cc:move:right', 0);
                }
                this._lastStrafe = strafe;
            }
        }

        // Looking
        if (this._rightStick.identifier !== -1) {
            // Apply a lower radial dead zone. We don't need an upper zone like with a real joypad
            applyRadialDeadZone(this._rightStick.pos, this._remappedPos, this.deadZone, 0);

            const movX = this._remappedPos.x * this.turnSpeed;
            const movY = this._remappedPos.y * this.turnSpeed;
            this.app.fire('cc:look', movX, movY);
        }
    }

    destroy() {
        this.enabled = false;
    }
}

class GamePadInput {
    /**
     * @type {number}
     * @private
     */
    _jumpTimeout;

    /**
     * @type {number}
     * @private
     */
    _lastForward = 0;

    /**
     * @type {number}
     * @private
     */
    _lastStrafe = 0;

    /**
     * @type {boolean}
     * @private
     */
    _lastJump = false;

    /**
     * @type {Vec2}
     * @private
     */
    _remappedPos = new Vec2();

    /**
     * @type {{ center: Vec2; pos: Vec2 }}
     * @private
     */
    _leftStick = {
        center: new Vec2(),
        pos: new Vec2()
    };

    /**
     * @type {{ center: Vec2; pos: Vec2 }}
     * @private
     */
    _rightStick = {
        center: new Vec2(),
        pos: new Vec2()
    };

    /**
     * @type {AppBase}
     */
    app;

    /**
     * @type {number}
     */
    deadZoneLow = 0.1;

    /**
     * @type {number}
     */
    deadZoneHigh = 0.1;

    /**
     * @type {number}
     */
    turnSpeed = 30;

    /**
     * @param {AppBase} app - The application.
     */
    constructor(app) {
        this.app = app;
    }

    /**
     * @param {number} dt - The delta time.
     */
    update(dt) {
        const gamepads = navigator.getGamepads ? navigator.getGamepads() : [];
    
        for (let i = 0; i < gamepads.length; i++) {
            const gamepad = gamepads[i];
    
            // Only proceed if we have at least 2 sticks
            if (gamepad && gamepad.mapping === 'standard' && gamepad.axes.length >= 4) {
                // Moving (left stick)
                this._leftStick.pos.set(gamepad.axes[0], gamepad.axes[1]);
                applyRadialDeadZone(this._leftStick.pos, this._remappedPos, this.deadZoneLow, this.deadZoneHigh);


                const forward = -this._remappedPos.y;
                if (this._lastForward !== forward) {
                    if (forward > 0) {
                        this.app.fire('cc:move:forward', Math.abs(forward));
                        this.app.fire('cc:move:backward', 0);
                    }
                    if (forward < 0) {
                        this.app.fire('cc:move:forward', 0);
                        this.app.fire('cc:move:backward', Math.abs(forward));
                    }
                    if (forward === 0) {
                        this.app.fire('cc:move:forward', 0);
                        this.app.fire('cc:move:backward', 0);
                    }
                    this._lastForward = forward;
                }
    
                const strafe = this._remappedPos.x;
                if (this._lastStrafe !== strafe) {
                    if (strafe > 0) {
                        this.app.fire('cc:move:left', 0);
                        this.app.fire('cc:move:right', Math.abs(strafe));
                    }
                    if (strafe < 0) {
                        this.app.fire('cc:move:left', Math.abs(strafe));
                        this.app.fire('cc:move:right', 0);
                    }
                    if (strafe === 0) {
                        this.app.fire('cc:move:left', 0);
                        this.app.fire('cc:move:right', 0);
                    }
                    this._lastStrafe = strafe;
                }
    
                // Looking (right stick)
                this._rightStick.pos.set(gamepad.axes[2], gamepad.axes[3]);
                applyRadialDeadZone(this._rightStick.pos, this._remappedPos, this.deadZoneLow, this.deadZoneHigh);
    
                const movX = this._remappedPos.x * this.turnSpeed;
                const movY = this._remappedPos.y * this.turnSpeed;
                this.app.fire('cc:look', movX, movY);
    
                // Jumping (bottom button of right cluster)
                if (gamepad.buttons[0].pressed && !this._lastJump) {
                    if (this._jumpTimeout) {
                        clearTimeout(this._jumpTimeout);
                    }
                    this.app.fire('cc:jump', true);
                    this._jumpTimeout = setTimeout(() => this.app.fire('cc:jump', false), 50);
                }
                this._lastJump = gamepad.buttons[0].pressed;
            }
        }
    }

    destroy() {

    }
}

// SCRIPTS

const DesktopInputScript = createScript('desktopInput');

DesktopInputScript.prototype.initialize = function () {
    this.input = new DesktopInput(this.app);
    this.on('enable', () => (this.input.enabled = true));
    this.on('disable', () => (this.input.enabled = false));
    this.on('destroy', () => this.input.destroy());
};

DesktopInputScript.prototype.update = function (dt) {
    if (this.input) {
        this.input.update(dt);
    }
};

const MobileInputScript = createScript('mobileInput');

MobileInputScript.attributes.add('deadZone', {
    title: 'Dead Zone',
    description: 'Radial thickness of inner dead zone of the virtual joysticks. This dead zone ensures the virtual joysticks report a value of 0 even if a touch deviates a small amount from the initial touch.',
    type: 'number',
    min: 0,
    max: 0.4,
    default: 0.3
});
MobileInputScript.attributes.add('turnSpeed', {
    title: 'Turn Speed',
    description: 'Maximum turn speed in degrees per second',
    type: 'number',
    default: 30
});
MobileInputScript.attributes.add('radius', {
    title: 'Radius',
    description: 'The radius of the virtual joystick in CSS pixels.',
    type: 'number',
    default: 50
});
MobileInputScript.attributes.add('_doubleTapInterval', {
    title: 'Double Tap Interval',
    description: 'The time in milliseconds between two taps of the right virtual joystick for a double tap to register. A double tap will trigger a cc:jump.',
    type: 'number',
    default: 300
});

MobileInputScript.prototype.initialize = function () {
    this.input = new MobileInput(this.app);
    this.input.deadZone = this.deadZone;
    this.input.turnSpeed = this.turnSpeed;
    this.input.radius = this.radius;
    this.input._doubleTapInterval = this._doubleTapInterval;
    this.on('enable', () => (this.input.enabled = true));
    this.on('disable', () => (this.input.enabled = false));
    this.on('destroy', () => this.input.destroy());
};

MobileInputScript.prototype.update = function (dt) {
    this.input.update(dt);
};

const GamePadInputScript = createScript('gamePadInput');

GamePadInputScript.attributes.add('deadZoneLow', {
    title: 'Low Dead Zone',
    description: "Radial thickness of inner dead zone of pad's joysticks. This dead zone ensures that all pads report a value of 0 for each joystick axis when untouched.",
    type: 'number',
    min: 0,
    max: 0.4,
    default: 0.1
});
GamePadInputScript.attributes.add('deadZoneHigh', {
    title: 'High Dead Zone',
    description: "Radial thickness of outer dead zone of pad's joysticks. This dead zone ensures that all pads can reach the -1 and 1 limits of each joystick axis.",
    type: 'number',
    min: 0,
    max: 0.4,
    default: 0.1
});
GamePadInputScript.attributes.add('turnSpeed', {
    title: 'Turn Speed',
    description: 'Maximum turn speed in degrees per second',
    type: 'number',
    default: 30
});

GamePadInputScript.prototype.initialize = function () {
    this.input = new GamePadInput(this.app);
    this.input.deadZoneLow = this.deadZoneLow;
    this.input.deadZoneHigh = this.deadZoneHigh;
    this.input.turnSpeed = this.turnSpeed;
    this.on('destroy', () => this.input.destroy());    
};

GamePadInputScript.prototype.update = function (dt) {
    this.input.update(dt);
};
