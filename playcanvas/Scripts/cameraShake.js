var CameraShakeController = pc.createScript('cameraShake');

CameraShakeController.attributes.add('targetPlayer', { type: 'entity', title: 'Player (blank = any)' });
CameraShakeController.attributes.add('duration', { type: 'number', default: 0.55 });
CameraShakeController.attributes.add('positionShake', { type: 'number', default: 0.65 });
CameraShakeController.attributes.add('rollShake', { type: 'number', default: 16 });
CameraShakeController.attributes.add('fovKick', { type: 'number', default: 14 });
CameraShakeController.attributes.add('decaySpeed', { type: 'number', default: 10 });

CameraShakeController.prototype.initialize = function () {
    this._trauma = 0;
    this._baseFov = this.entity.camera ? this.entity.camera.fov : 60;
    this._offsetPos = new pc.Vec3();
    this._offsetRot = new pc.Vec3();

    this._onBonked = (player, intensity = 1.0) => {
        if (this.targetPlayer && player && player !== this.targetPlayer) return;
        this._trauma = Math.min(1.0, this._trauma + 0.85 * intensity);
    };

    this.app.on('player:bonked', this._onBonked);
    this.on('destroy', () => {
        this.app.off('player:bonked', this._onBonked);
    });
};

CameraShakeController.prototype.update = function (dt) {
    // Clear previous frame's additive offset so follow scripts stay clean
    this.entity.setLocalPosition(
        this.entity.getLocalPosition().sub(this._offsetPos)
    );
    const rot = this.entity.getLocalEulerAngles();
    this.entity.setLocalEulerAngles(
        rot.x - this._offsetRot.x,
        rot.y - this._offsetRot.y,
        rot.z - this._offsetRot.z
    );
    this._offsetPos.set(0, 0, 0);
    this._offsetRot.set(0, 0, 0);

    if (this._trauma <= 0.001) {
        this._trauma = 0;
        if (this.entity.camera) {
            this.entity.camera.fov = pc.math.lerp(this.entity.camera.fov, this._baseFov, Math.min(1, dt * this.decaySpeed));
        }
        return;
    }

    const shake = this._trauma * this._trauma; // snappy peak, smooth tail
    const rand = () => Math.random() * 2 - 1;

    this._offsetPos.set(
        rand() * this.positionShake * shake,
        rand() * this.positionShake * shake,
        rand() * this.positionShake * 0.5 * shake
    );
    this._offsetRot.set(
        rand() * this.rollShake * 0.5 * shake,
        rand() * this.rollShake * 0.35 * shake,
        rand() * this.rollShake * shake
    );

    const curPos = this.entity.getLocalPosition();
    this.entity.setLocalPosition(curPos.add(this._offsetPos));

    const curRot = this.entity.getLocalEulerAngles();
    this.entity.setLocalEulerAngles(
        curRot.x + this._offsetRot.x,
        curRot.y + this._offsetRot.y,
        curRot.z + this._offsetRot.z
    );

    if (this.entity.camera) {
        const targetFov = this._baseFov + this.fovKick * shake;
        this.entity.camera.fov = pc.math.lerp(this.entity.camera.fov, targetFov, Math.min(1, dt * 18));
    }

    this._trauma = Math.max(0, this._trauma - dt / Math.max(0.05, this.duration));
};