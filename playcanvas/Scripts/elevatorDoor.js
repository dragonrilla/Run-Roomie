var { createScript } = pc;

const ElevatorDoorScript = createScript('elevatorDoorObject');
ElevatorDoorScript.attributes.add('p1_PromptText', { type: 'string', default: '[E] to open door' });
ElevatorDoorScript.attributes.add('p2_PromptText', { type: 'string', default: '[O] to open door' });
ElevatorDoorScript.attributes.add('busyText', { type: 'string', default: 'Elevator is in use, please wait your turn.' });
ElevatorDoorScript.attributes.add('animDuration', { type: 'number', default: 10.0, title: 'One-Shot Cycle (sec)' });
ElevatorDoorScript.attributes.add('toggleParam', { type: 'string', default: 'isOpened' });
ElevatorDoorScript.attributes.add('elevatorEntity', { type: 'entity', title: 'Elevator Controller Entity' });
ElevatorDoorScript.attributes.add('animEntity', { type: 'entity', title: 'ElevatorAnimation Entity (with Anim)' });

ElevatorDoorScript.prototype.initialize = function() {
    this.isAnimating = false;
    this._animTimer = null;
};

ElevatorDoorScript.prototype._getController = function() {
    return this.elevatorEntity?.script?.elevatorController || null;
};

ElevatorDoorScript.prototype.getPlayerId = function(actor) {
    if (!actor) return 1;

    const entity = actor.entity || actor;
    if (entity && entity.tags) {
        if (entity.tags.has('player2')) return 2;
        if (entity.tags.has('player1')) return 1;
    }

    if (typeof actor === 'number') {
        return actor === 2 ? 2 : 1;
    }
    return actor.playerId || actor.playerNum || 1;
};

ElevatorDoorScript.prototype.message = function(actor) {
    const playerId = this.getPlayerId(actor);
    const ctrl = this._getController();

    if (ctrl && typeof ctrl.isBusyForPlayerId === 'function' && ctrl.isBusyForPlayerId(playerId)) {
        return this.busyText;
    }
    return playerId === 2 ? this.p2_PromptText : this.p1_PromptText;
};

ElevatorDoorScript.prototype._finishCycle = function(playerId) {
    this.isAnimating = false;
    this._animTimer = null;

    const ctrl = this._getController();
    if (ctrl) {
        if (typeof ctrl.notifyDoorClosed === 'function') {
            ctrl.notifyDoorClosed();
        } else if (typeof ctrl.onDoorInteract === 'function') {
            ctrl.onDoorInteract(false, playerId);
        }
    }
};

ElevatorDoorScript.prototype.interact = function(actor) {
    if (this.isAnimating) return this._getController();

    const playerId = this.getPlayerId(actor);
    const ctrl = this._getController();

    if (ctrl && typeof ctrl.isBusyForPlayerId === 'function' && ctrl.isBusyForPlayerId(playerId)) {
        return ctrl;
    }

    this.isAnimating = true;

    const target = this.animEntity || this.entity.parent || this.entity;
    if (target?.anim && this.toggleParam) {
        target.anim.setTrigger(this.toggleParam);
    }

    if (ctrl && typeof ctrl.onDoorInteract === 'function') {
        ctrl.onDoorInteract(true, playerId);
    }

    if (this._animTimer) clearTimeout(this._animTimer);
    this._animTimer = setTimeout(() => {
        this._finishCycle(playerId);
    }, Math.max(0.1, this.animDuration) * 1000);

    return ctrl;
};

ElevatorDoorScript.prototype.onDestroy = function() {
    if (this._animTimer) {
        clearTimeout(this._animTimer);
        this._animTimer = null;
    }
};