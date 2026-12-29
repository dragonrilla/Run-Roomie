const HideOwnBody = pc.createScript('hideOwnBody');

HideOwnBody.attributes.add('player2CameraEntity', {
    type: 'entity',
    title: 'Player 2 Camera'
});

HideOwnBody.attributes.add('bodyEntities', {
    type: 'entity',
    array: true,
    title: 'Player 2 Body Entities'
});

HideOwnBody.prototype.initialize = function () {
    this._onPrerender = (camera) => {
        if (this.player2CameraEntity && camera === this.player2CameraEntity.camera) {
            this._setBodiesEnabled(false);
        }
    };

    this._onPostrender = (camera) => {
        if (this.player2CameraEntity && camera === this.player2CameraEntity.camera) {
            this._setBodiesEnabled(true);
        }
    };

    this.app.scene.on('prerender', this._onPrerender);
    this.app.scene.on('postrender', this._onPostrender);

    this.on('destroy', () => {
        this.app.scene.off('prerender', this._onPrerender);
        this.app.scene.off('postrender', this._onPostrender);
    });
};

HideOwnBody.prototype._setBodiesEnabled = function (state) {
    if (!this.bodyEntities) return;
    for (let i = 0; i < this.bodyEntities.length; i++) {
        const ent = this.bodyEntities[i];
        if (ent) {
            ent.enabled = state;
        }
    }
};