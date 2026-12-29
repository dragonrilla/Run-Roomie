/*const AddCollider = pc.createScript('add-collider');

// * Script Structure *
// ScriptName.prototype.initialize = function() >> start()
// ScriptName.prototype.MethodName = function() >> method()

AddCollider.prototype.initialize = function() {
    this.entity.findComponents('render').forEach((render) => {
        const entity = render.entity;

        if (entity.tags.has('_nocol')) {
            return;
        }

        entity.addComponent('rigidbody', {
            type: 'static'
        });
        entity.addComponent('collision', {
            type: 'mesh',
            renderAsset: render.asset
        });
    });
};*/

const AddCollider = pc.createScript('add-collider');

AddCollider.prototype.initialize = function() {
    this.entity.findComponents('render').forEach((render) => {
        const entity = render.entity;

        if (entity.tags.has('_nocol')) {
            return;
        }

        if (!entity.rigidbody) {
            entity.addComponent('rigidbody', { type: 'static' });
        }

        if (!entity.collision) {
            if (render.asset) {
                entity.addComponent('collision', {
                    type: 'mesh',
                    renderAsset: render.asset
                });
            }
        }
    });
};

/*const AddCollider = pc.createScript('add-collider');

AddCollider.attributes.add('batchGroupId', {
    type: 'number',
    default: -1,
    title: 'Batch Group Id',
    description: 'Set to -1 to skip batching, or enter the Batch Group ID from Settings > Batch Groups.'
});

AddCollider.prototype.initialize = function() {
    this.entity.findComponents('render').forEach((render) => {
        const entity = render.entity;

        if (entity.tags.has('_nocol')) {
            return;
        }

        if (!entity.rigidbody) {
            entity.addComponent('rigidbody', { type: 'static' });
        }

        if (!entity.collision) {
            if (render.asset) {
                entity.addComponent('collision', {
                    type: 'mesh',
                    renderAsset: render.asset
                });
            }
        }

        if (this.batchGroupId >= 0 && !entity.tags.has('_nobatch')) {
            render.batchGroupId = this.batchGroupId;
        }
    });
};*/