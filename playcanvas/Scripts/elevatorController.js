var { createScript } = pc;

const ElevatorController = createScript('elevatorController');

ElevatorController.attributes.add('animEntity', { type: 'entity', title: 'Anim Entity' });
ElevatorController.attributes.add('triggerEntity', { type: 'entity', title: 'Inside Trigger Entity' });

ElevatorController.attributes.add('upstairsDoorEntity', { type: 'entity', title: 'Upstairs Door Entity (with Anim)' });
ElevatorController.attributes.add('upstairsDoorParam', { type: 'string', default: 'isOpened', title: 'Upstairs Door Param' });
ElevatorController.attributes.add('downstairsDoorEntity', { type: 'entity', title: 'Downstairs Door Entity (with Anim)' });
ElevatorController.attributes.add('downstairsDoorParam', { type: 'string', default: 'isOpened', title: 'Downstairs Door Param' });

ElevatorController.attributes.add('travelOffset', { type: 'number', default: 50, title: 'Downward Travel Distance (Y)' });
ElevatorController.attributes.add('lerpSpeed', { type: 'number', default: 2.5, title: 'Travel Speed' });
ElevatorController.attributes.add('arrivalThreshold', { type: 'number', default: 0.5, title: 'Arrival Distance Threshold' });
ElevatorController.attributes.add('returnWaitSeconds', { type: 'number', default: 3.0, title: 'Wait Downstairs Before Return (sec)' });


ElevatorController.prototype.initialize = function () {
    // States: 'idle_top', 'moving_down', 'idle_bottom', 'moving_up'
    this.state = 'idle_top';
    this.p1Entity = null;
    this.p2Entity = null;

    this.p1Inside = false;
    this.p2Inside = false;
    this.activePlayerId = null;

    this._doorOpen = false;
    this._returnTimer = 0;

    this.topY = null;
    this.bottomY = null;

    if (this.animEntity) {
        const startPos = this.animEntity.getPosition();
        this.topY = startPos.y;
        this.bottomY = this.topY - this.travelOffset;
        this._moveElevator(startPos.x, this.topY, startPos.z);
    }

    this._bindTrigger();
};

ElevatorController.prototype._isMoving = function () {
    return this.state === 'moving_down' || this.state === 'moving_up';
};

ElevatorController.prototype._moveElevator = function (x, y, z) {
    const prevPos = this.animEntity.getPosition();
    const dy = y - prevPos.y;

    if (this.animEntity.rigidbody && this.animEntity.rigidbody.type === pc.BODYTYPE_KINEMATIC) {
        this.animEntity.rigidbody.teleport(x, y, z);
    } else {
        this.animEntity.setPosition(x, y, z);
    }

    if (dy !== 0) {
        this._carryInsidePlayers(dy);
    }
};

ElevatorController.prototype._carryInsidePlayers = function (dy) {
    const entries = [
        { key: 'p1', entity: this.p1Entity, inside: this.p1Inside },
        { key: 'p2', entity: this.p2Entity, inside: this.p2Inside }
    ];

    for (let i = 0; i < entries.length; i++) {
        const { key, entity, inside } = entries[i];
        if (!entity) continue;

        const shouldCarry = inside || (this._isMoving() && this._riderParents?.[key]);
        if (!shouldCarry) continue;

        this._setPlayerElevatorLock(entity, true);

        const pos = entity.getPosition();
        const nextY = pos.y + dy;

        if (entity.rigidbody) {
            // Kinematic/dynamic bodies need teleport() so Ammo doesn't snap them back to old Y
            if (entity.rigidbody.type === pc.BODYTYPE_DYNAMIC) {
                entity.rigidbody.linearVelocity = new pc.Vec3(0, 0, 0);
            }
            entity.rigidbody.teleport(pos.x, nextY, pos.z);
        } else {
            entity.setPosition(pos.x, nextY, pos.z);
        }
    }
};

ElevatorController.prototype._setPlayerElevatorLock = function (entity, locked) {
    if (!entity) return;

    const cc = entity.script?.characterController || entity.script?.CharacterController;
    if (cc) {
        if (locked) {
            if (cc._prevGravity === undefined && typeof cc.gravity === 'number') {
                cc._prevGravity = cc.gravity;
            }
            cc.gravity = 0;
            if (cc.velocity) cc.velocity.y = 0;
            if (cc.verticalVelocity !== undefined) cc.verticalVelocity = 0;
            cc._elevatorLocked = true;
        } else if (cc._elevatorLocked) {
            if (cc._prevGravity !== undefined) {
                cc.gravity = cc._prevGravity;
                delete cc._prevGravity;
            }
            cc._elevatorLocked = false;
        }
    }

    if (entity.rigidbody && locked) {
        entity.rigidbody.linearVelocity = new pc.Vec3(0, 0, 0);
        entity.rigidbody.angularVelocity = new pc.Vec3(0, 0, 0);
    }
};

ElevatorController.prototype._getPlayerIdFromEntity = function (entity) {
    if (!entity || !entity.tags) return null;
    if (entity.tags.has('player2')) return 2;
    if (entity.tags.has('player1')) return 1;
    return null;
};

ElevatorController.prototype._openDoor = function (door, paramName) {
    if (!door || !paramName) return;
    const target = door.anim ? door : (door.script?.elevatorDoorObject?.animEntity || null);
    if (target?.anim) {
        target.anim.setTrigger(paramName);
    }
};

ElevatorController.prototype._bindTrigger = function () {
    if (!this.triggerEntity || !this.triggerEntity.collision) return;

    const onEnter = (entity) => {
        const playerId = this._getPlayerIdFromEntity(entity);
        if (playerId === 1) {
            this.p1Inside = true;
            this.p1Entity = entity;
            this._setPlayerElevatorLock(entity, true);
        }
        if (playerId === 2) {
            this.p2Inside = true;
            this.p2Entity = entity;
            this._setPlayerElevatorLock(entity, true);
        }
    };

    const onLeave = (entity) => {
        const playerId = this._getPlayerIdFromEntity(entity);
        const moving = this._isMoving();

        if (playerId === 1 && entity === this.p1Entity) {
            this.p1Inside = false;
            if (!moving) {
                this._setPlayerElevatorLock(entity, false);
                this.p1Entity = null;
            }
        }
        if (playerId === 2 && entity === this.p2Entity) {
            this.p2Inside = false;
            if (!moving) {
                this._setPlayerElevatorLock(entity, false);
                this.p2Entity = null;
            }
        }
    };

    this.triggerEntity.collision.on('triggerenter', onEnter);
    this.triggerEntity.collision.on('triggerleave', onLeave);

    this.on('destroy', () => {
        if (this.triggerEntity && this.triggerEntity.collision) {
            this.triggerEntity.collision.off('triggerenter', onEnter);
            this.triggerEntity.collision.off('triggerleave', onLeave);
        }
    });
};

ElevatorController.prototype.isBusyForPlayerId = function (playerId) {
    const isMoving = (this.state === 'moving_down' || this.state === 'moving_up');
    if (!isMoving) return false;
    return this.activePlayerId !== null && playerId !== this.activePlayerId;
};

// Optional helper if you have a call button or external script wanting Player 2 upstairs
ElevatorController.prototype.callToTop = function (playerId = 2) {
    if (this.state === 'idle_top') return;
    if (this.state === 'moving_down' && this.activePlayerId !== null && playerId !== this.activePlayerId) {
        return;
    }
    this._doorOpen = false;
    this._returnTimer = 0;
    this.state = 'moving_up';
};

// Called by DoorScript when player presses [E] or [O]
ElevatorController.prototype.onDoorInteract = function (isOpened, playerId) {
    this._doorOpen = isOpened;

    if (isOpened) {
        this._returnTimer = 0;
        const isPlayerInside = (playerId === 1 && this.p1Inside) || (playerId === 2 && this.p2Inside);
        if (isPlayerInside) {
            this.activePlayerId = playerId;
        }
    } else {
        this._tryStartTravelAfterClose();
    }
};

ElevatorController.prototype._setRiderParent = function (entity, slotKey, attach) {
    if (!entity || !this.animEntity) return;
    this._riderParents = this._riderParents || {};

    if (attach) {
        if (!this._riderParents[slotKey] && entity.parent !== this.animEntity) {
            this._riderParents[slotKey] = entity.parent;
            entity.reparent(this.animEntity);
        }
    } else if (this._riderParents[slotKey]) {
        const prevParent = this._riderParents[slotKey];
        delete this._riderParents[slotKey];
        if (entity.parent === this.animEntity && prevParent) {
            entity.reparent(prevParent);
        }
    }
};

// Optional: Call this if your door's anim graph auto-closes on its own
ElevatorController.prototype.notifyDoorClosed = function () {
    this._doorOpen = false;
    this._tryStartTravelAfterClose();
};

ElevatorController.prototype._tryStartTravelAfterClose = function () {
    const anyoneInside = this.p1Inside || this.p2Inside;
    if (this.state === 'idle_top' && anyoneInside) {
        this.state = 'moving_down';
        this._returnTimer = 0;
    } else if (this.state === 'idle_bottom' && anyoneInside) {
        this.state = 'moving_up';
        this._returnTimer = 0;
    }
};

ElevatorController.prototype.update = function (dt) {
    if (!this.animEntity || this.topY === null || this.bottomY === null) return;
    const pos = this.animEntity.getPosition();

    if (this.state === 'moving_down') {
        const nextY = pc.math.lerp(pos.y, this.bottomY, Math.min(1, dt * this.lerpSpeed));
        this._moveElevator(pos.x, nextY, pos.z);

        if (Math.abs(this.bottomY - nextY) <= this.arrivalThreshold) {
            this._moveElevator(pos.x, this.bottomY, pos.z);
            this.state = 'idle_bottom';
            this.activePlayerId = null;
            this._returnTimer = this.returnWaitSeconds;
            this._openDoor(this.downstairsDoorEntity, this.downstairsDoorParam);
        }

    } else if (this.state === 'moving_up') {
        const nextY = pc.math.lerp(pos.y, this.topY, Math.min(1, dt * this.lerpSpeed));
        this._moveElevator(pos.x, nextY, pos.z);

        if (Math.abs(this.topY - nextY) <= this.arrivalThreshold) {
            this._moveElevator(pos.x, this.topY, pos.z);
            this.state = 'idle_top';
            this.activePlayerId = null;
            this._openDoor(this.upstairsDoorEntity, this.upstairsDoorParam);
        }

    } else if (this.state === 'idle_bottom') {
        const anyoneInside = this.p1Inside || this.p2Inside;
        if (!this._doorOpen && !anyoneInside) {
            this._returnTimer -= dt;

            if (this._returnTimer <= 0) {
                this.state = 'moving_up';
            }
        }
    }
};

