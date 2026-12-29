var { math, Vec2, Vec3, Mat4 } = pc; 

// Garbage Collectors
// Global Variables - cannot reuse the same names even in different scripts
const tmpVa = new Vec2(); // to track up/down or left/right movement 
const tmpV1 = new Vec3();
const tmpV2 = new Vec3();
const tmpM1 = new Mat4();

const LOOK_MAX_ANGLE = 45;

const tmpStepStartLow = new Vec3();
const tmpStepEndLow = new Vec3();
const tmpStepStartHigh = new Vec3();
const tmpStepEndHigh = new Vec3();
const tmpStepDir = new Vec3();

class MovementController{

    /**
     * @private
     * @type {Entity}
     */
    _camera;

    /**
     * @private
     * @type {RigidBodyComponent}
     */
    _rigidbody;

    /**
     * @type {boolean}
     * @private
     */
    _jumping = false;

    /**
     * @type {number}
     */
    _pMouseSens = 0.08;

    /**
     * @type {Vec2}
     */
    vec2 = new Vec2();

    /**
     * @type {number}
     */
    jumpForce = 600;

     /**
     * @type {Record<string, boolean | number>}
     */
    controls = {
        forward: 0,
        backward: 0,
        left: 0,
        right: 0,
        jump: false,
        sprint: false
    };

    /**
     * @type {number}
     */
    speedGround = 50;

    /**
     * @type {number}
     */
    speedAir = 5;

    /**
     * @type {number}
     */
    sprintMult = 1.5;

    /**
     * @type {number}
     */
    velocityDampingGround = 0.99;

    /**
     * @type {number}
     */
    velocityDampingAir = 0.99925;

    /**
     * Maximum vertical height of a stair step the character can climb smoothly.
     * @type {number}
     */
    maxStepHeight = 0.45;

    /**
     * Upward velocity applied when stepping onto a low ledge.
     * @type {number}
     */
    stepUpSpeed = 5;

    /**
     * Get the foot position // coordinates of the player
     * @type {number}
     */
    footOffset = 0.85;

    /**
     * Pre-added gap // distance from player's foot (outer boundary)
     * @type {number}
     */
    stepCheckDistance = 0.8;
    

    // Check if Camera and RigidBody is defined
    // This @param code block is to let you know the Names and Object Types that should be subbed into the Constructor's brackets
    // Names at @param, the consturctor brackets, and this.xxx = name; must all be the same;
    /**
     * @param {AppBase} app - The application.
     * @param {Entity} camera - The camera entity.
     * @param {Entity} entity - The controller entity.
     * @param {Entity} playerId - The player ID.
     */
    constructor(app, camera, entity, playerId) {
        this.app = app;
        this.entity = entity;
        this.playerId = playerId;

        // Check for Camera existance. If none, throw Error
        if (!camera){
            throw new Error("No Camera found.");
        }

        // Camera exist, baru save the value (Safety Check)
        this._camera = camera; 
        // connecting the permanent internal value with the temporary variable parameter (this will be subbed into the constructor's brackets)

        // Check for RigidBody existance. If none, throw Error
        if (!entity.rigidbody) {
            throw new Error('No rigidbody component found');
        }
        this._rigidbody = entity.rigidbody;
        
        // Stamina state (matches UiStats max of 20)
        this.stamina = 20;
        this.maxStamina = 20;
        this._lastSprintState = false;

        // Calling Global Events
        // Calling Mouse Sensitivity
        this.app.on (`${playerId}:mouse_sens`, (lookX, lookY) => {
            this.vec2.x = math.clamp (this.vec2.x - lookY * this._pMouseSens, -LOOK_MAX_ANGLE, LOOK_MAX_ANGLE);
            this.vec2.y -= lookX * this._pMouseSens; // no boundary cuz we wanna allow 360 spin on horizontal view
        });


        // Calling Movement Events
        this.app.on(`${playerId}:forward`, (val) => {
            this.controls.forward = val;
            this._updateWalkAnim();
        });

        this.app.on (`${playerId}:backward`, (val) => {
            this.controls.backward = val; 
            if (entity.anim) {
                entity.anim.setBoolean('backward', Boolean(val));
            }
        });

        this.app.on (`${playerId}:left`, (val) => {
            this.controls.left = val; 
            this._updateWalkAnim();
        });

        this.app.on (`${playerId}:right`, (val) => {
            this.controls.right = val; 
            this._updateWalkAnim();
        });

        this.app.on(`${playerId}:jump`, (state) => {
            this.controls.jump = state;
        });

        this.app.on(`${playerId}:sprint`, (state) => {
            this.controls.sprint = state;
            this._syncSprintState();
        });

        this.app.on(`${playerId}:stamina`, (current, max = 20) => {
            this.stamina = current;
            this.maxStamina = max;
            this._syncSprintState();
        });
    }

    _updateWalkAnim() {
        if (!this.entity.anim) return;

        const isWalking = Boolean(
            this.controls.forward || 
            this.controls.left || 
            this.controls.right
        );
        this.entity.anim.setBoolean('walk', isWalking);
    }

    /**
     * @private
     */
    _checkIfGrounded() {
        const pos = this.entity.getPosition();
        const r = 0.25;
        const offsets = [
            [0,0],
            [r, 0],
            [-r, 0],
            [0, r],
            [0, -r]
        ];

        this._grounded = false;
        for (let i = 0; i < offsets.length; i++) {
            const start = tmpV1.set(pos.x + offsets[i][0], pos.y + 0.5, pos.z + offsets[i][1]);
            const end = tmpV2.set(pos.x + offsets[i][0], pos.y - 0.15, pos.z + offsets[i][1]);
            if (this._rigidbody.system.raycastFirst(start, end)) {
                this._grounded = true;
                break;
            }
        }

        const vy = this._rigidbody.linearVelocity.y;
        if (this._jumping && this._grounded && vy <= 0.05) {
            this._jumping = false;
            this.entity.anim?.setBoolean('jump', false);
        }
    }

    /**
     * @private
     */
    _jump() {
        if (this.controls.jump && !this._jumping && this._grounded) {
            this._jumping = true;
            this.controls.jump = false;
            this._rigidbody.applyImpulse(0, this.jumpForce, 0);
            this.entity.anim?.setBoolean('jump', true);
        }
    }

    /**
     * @private
     */
    _sprint() {
        const isMoving = Boolean(this.controls.forward || this.controls.backward || this.controls.left || this.controls.right);
        return Boolean(this.controls.sprint && isMoving && this.stamina > 0);
    }

    _syncSprintState() {
        const activeSprint = this._sprint();
        if (activeSprint !== this._lastSprintState) {
            this._lastSprintState = activeSprint;
            this.app.fire(`${this.playerId}:sprint`, activeSprint);
        }
    }
    
    /**
     * @private
     */
    _vec2() {
        const pos = this.entity.getPosition();
        this._rigidbody.teleport(pos.x, pos.y, pos.z, 0, this.vec2.y + 180, 0);

        this._camera.setLocalEulerAngles(this.vec2.x, 180, 0);
    }

    /**
     * @param {number} dt - The delta time.
     */
    _move(dt) {
        tmpM1.setFromAxisAngle(Vec3.UP, this.vec2.y);
        const dir = tmpV1.set(0, 0, 0);
        if (this.controls.forward) {
            dir.add(tmpV2.set(0, 0, -this.controls.forward));
        }
        if (this.controls.backward) {
            dir.add(tmpV2.set(0, 0, this.controls.backward));
        } 
        if (this.controls.left) {
            dir.add(tmpV2.set(-this.controls.left, 0, 0));
        }
        if (this.controls.right) {
            dir.add(tmpV2.set(this.controls.right, 0, 0));
        }
        tmpM1.transformVector(dir, dir);
        this._stepUp(dir); // added to help player climb stairs

        this._syncSprintState();

        let speed = this._grounded ? this.speedGround : this.speedAir;
        if (this._sprint()) {
            speed *= this.sprintMult;
        }

        const accel = dir.mulScalar(speed * dt);
        const velocity = this._rigidbody.linearVelocity.add(accel);

        const damping = this._grounded ? this.velocityDampingGround : this.velocityDampingAir;
        const mult = Math.pow(damping, dt * 1e3);
        velocity.x *= mult;
        velocity.z *= mult;

        this._rigidbody.linearVelocity = velocity;
    }

    /**
     * Lower and Upper Raycast for climbing stairs.
     * @param {Vec3} moveDir - World-space horizontal movement direction.
     * @private
     */
    _stepUp(moveDir) {
        // _checkIfGrounded - if player not touching floor, jangan execute climbing stairs, terus exit _stepUp()
        if (!this._grounded) return;

        const sqLen = moveDir.lengthSq(); // maths
        if (sqLen < 0.0001) return; // check if player is trying to move (0.0001 position). else exit_stepUp()

        tmpStepDir.copy(moveDir).normalize();
        const pos = this.entity.getPosition();
        const lowY = pos.y + this.footOffset;
        const highY = lowY + this.maxStepHeight;

        // Lower raycast: checks for a step riser near foot level
        tmpStepStartLow.set(pos.x, lowY, pos.z);
        tmpStepEndLow.copy(tmpStepStartLow).addScaled(tmpStepDir, this.stepCheckDistance);

        // Upper ray: checks that space above the step is clear (not a tall wall)
        tmpStepStartHigh.set(pos.x, highY, pos.z);
        tmpStepEndHigh.copy(tmpStepStartHigh).addScaled(tmpStepDir, this.stepCheckDistance);

        const hitLow = this._rigidbody.system.raycastFirst(tmpStepStartLow, tmpStepEndLow);
        const hitHigh = this._rigidbody.system.raycastFirst(tmpStepStartHigh, tmpStepEndHigh);

        if (hitLow && !hitHigh) {
            const vel = this._rigidbody.linearVelocity;
            if (vel.y < this.stepUpSpeed) {
                vel.y = this.stepUpSpeed;
                this._rigidbody.linearVelocity = vel;
            }
        }
    }

    /**
     * @param {number} dt - The delta time.
     */
    update(dt) {
        this._checkIfGrounded();
        this._jump();
        this._vec2();
        this._move(dt);
    }

    destroy() {
        this.app.off(`${this.playerId}:mouse_sens`, this._onMouseSens);
        this.app.off(`${this.playerId}:forward`, this._onForward);
        this.app.off(`${this.playerId}:backward`, this._onBackward);
        this.app.off(`${this.playerId}:left`, this._onLeft);
        this.app.off(`${this.playerId}:right`, this._onRight);
        this.app.off(`${this.playerId}:jump`, this._onJump);
        this.app.off(`${this.playerId}:sprint`, this._onSprint);
        this.app.off(`${this.playerId}:stamina`, this._onStamina);
    }
}

// SCRIPTS

const CCScript = pc.createScript('CharacterController');

CCScript.attributes.add('playerId', { type: 'string', title: 'Player ID' }); 
CCScript.attributes.add('camera', { type: 'entity' });
CCScript.attributes.add('lookSens', { type: 'number', default: 0.08 });
CCScript.attributes.add('speedGround', { type: 'number', default: 50 });
CCScript.attributes.add('speedAir', { type: 'number', default: 5 });
CCScript.attributes.add('sprintMult', { type: 'number', default: 1.5 });
CCScript.attributes.add('velocityDampingGround', { type: 'number', default: 0.99 });
CCScript.attributes.add('velocityDampingAir', { type: 'number', default: 0.99925 });
CCScript.attributes.add('jumpForce', { type: 'number', default: 600 });
CCScript.attributes.add('maxStepHeight', { type: 'number', default: 0.45 });
CCScript.attributes.add('stepUpSpeed', { type: 'number', default: 5.0 });
CCScript.attributes.add('footOffset', { type: 'number', default:  0.85 });
CCScript.attributes.add('stepCheckDistance', { type: 'number', default: 0.8 });

CCScript.prototype.initialize = function () {
    this.controller = new MovementController(this.app, this.camera, this.entity, this.playerId);
    this.controller._pMouseSens = this.lookSens;
    this.controller.speedGround = this.speedGround;
    this.controller.speedAir = this.speedAir;
    this.controller.sprintMult = this.sprintMult;
    this.controller.velocityDampingGround = this.velocityDampingGround;
    this.controller.velocityDampingAir = this.velocityDampingAir;
    this.controller.jumpForce = this.jumpForce;
    this.controller.maxStepHeight = this.maxStepHeight;
    this.controller.stepUpSpeed = this.stepUpSpeed;
    this.controller.footOffset = this.footOffset;
    this.controller.stepCheckDistance = this.stepCheckDistance;

    this.on('destroy', () => this.controller.destroy());
};

CCScript.prototype.update = function (dt) {
    this.controller.update(dt);
};
