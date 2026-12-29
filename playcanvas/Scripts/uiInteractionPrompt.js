var UiInteractionPrompts = pc.createScript('uiInteractionPrompt');

UiInteractionPrompts.attributes.add('p1PlayerEntity', { type: 'entity', title: 'Player 1 Entity' });
UiInteractionPrompts.attributes.add('p2PlayerEntity', { type: 'entity', title: 'Player 2 Entity' });
UiInteractionPrompts.attributes.add('p1TextEntity', { type: 'entity', title: 'P1 Text Element' });
UiInteractionPrompts.attributes.add('p2TextEntity', { type: 'entity', title: 'P2 Text Element' });
UiInteractionPrompts.attributes.add('p1BackdropEntity', { type: 'entity', title: 'P1 Backdrop Image' });
UiInteractionPrompts.attributes.add('p2BackdropEntity', { type: 'entity', title: 'P2 Backdrop Image' });
UiInteractionPrompts.attributes.add('hideWhenEmpty', { type: 'boolean', default: true });

UiInteractionPrompts.prototype.initialize = function () {

    this._bindPlayer(this.p1PlayerEntity, this.p1TextEntity, this.p1BackdropEntity, '_onP1Prompt');
    this._bindPlayer(this.p2PlayerEntity, this.p2TextEntity, this.p2BackdropEntity, '_onP2Prompt');
};

UiInteractionPrompts.prototype._bindPlayer = function (playerEntity, textEntity, backdropEntity, handlerKey) {
    if (!playerEntity || !textEntity?.element) return;

    const backdrop = backdropEntity || textEntity.parent;
    textEntity.element.text = '';
    if (this.hideWhenEmpty && backdrop) backdrop.enabled = false;

    const handler = (promptText) => {
        const text = promptText || '';
        textEntity.element.text = text;
        if (this.hideWhenEmpty && backdrop) {
            backdrop.enabled = text.length > 0;
        }
    };

    this[handlerKey] = handler;
    const eventName = `${playerEntity.name}:prompt`;
    console.log('Bound prompt listener:', eventName);
    this.app.on(eventName, handler, this);
};

UiInteractionPrompts.prototype.destroy = function () {
    if (this.p1PlayerEntity && this._onP1Prompt) {
        this.app.off(`${this.p1PlayerEntity.name}:prompt`, this._onP1Prompt, this);
    }
    if (this.p2PlayerEntity && this._onP2Prompt) {
        this.app.off(`${this.p2PlayerEntity.name}:prompt`, this._onP2Prompt, this);
    }
};