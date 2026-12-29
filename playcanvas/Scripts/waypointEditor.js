var WaypointGizmo = pc.createScript('waypointGizmo');

WaypointGizmo.attributes.add('width', {
    type: 'number',
    default: 2.0,
    title: 'Road/Path Width'
});

WaypointGizmo.attributes.add('previousWaypoint', {
    type: 'entity',
    default: null,
    title: 'Previous Waypoint'
});

WaypointGizmo.attributes.add('showInRuntime', {
    type: 'boolean',
    default: true,
    title: 'Draw at Runtime / Editor'
});

// Global Variables
// Scratch vectors to avoid per-frame allocations
var _pos = new pc.Vec3();
var _right = new pc.Vec3();
var _p1 = new pc.Vec3();
var _p2 = new pc.Vec3();
var _prevPos = new pc.Vec3();
var _prevRight = new pc.Vec3();
var _prevP1 = new pc.Vec3();
var _prevP2 = new pc.Vec3();
var _temp = new pc.Vec3();

WaypointGizmo.prototype.initialize = function () {
    this._selectedColor = new pc.Color(1, 1, 0, 1);       // Yellow
    this._unselectedColor = new pc.Color(1, 1, 0, 0.5);   // Dimmed yellow
    this._widthColor = new pc.Color(1, 1, 1, 1);          // White
    this._linkColor = new pc.Color(1, 0, 0, 1);           // Red
};

WaypointGizmo.prototype._isSelected = function () {
    // In PlayCanvas Editor selection scripts, check if this entity is active/selected
    return Boolean(this.entity._isSelected);
};

WaypointGizmo.prototype._drawWireSphere = function (center, radius, color) {
    var segments = 12;
    var step = (Math.PI * 2) / segments;

    // XY, XZ, and YZ rings to approximate Gizmos.DrawSphere
    for (var i = 0; i < segments; i++) {
        var a0 = i * step;
        var a1 = (i + 1) * step;
        var c0 = Math.cos(a0) * radius;
        var s0 = Math.sin(a0) * radius;
        var c1 = Math.cos(a1) * radius;
        var s1 = Math.sin(a1) * radius;

        // XY circle
        _p1.set(center.x + c0, center.y + s0, center.z);
        _p2.set(center.x + c1, center.y + s1, center.z);
        this.app.renderLine(_p1, _p2, color);

        // XZ circle
        _p1.set(center.x + c0, center.y, center.z + s0);
        _p2.set(center.x + c1, center.y, center.z + s1);
        this.app.renderLine(_p1, _p2, color);

        // YZ circle
        _p1.set(center.x, center.y + c0, center.z + s0);
        _p2.set(center.x, center.y + c1, center.z + s1);
        this.app.renderLine(_p1, _p2, color);
    }
};

WaypointGizmo.prototype.update = function () {
    // Optionally restrict to PlayCanvas Editor or debug mode
    if (!this.showInRuntime && !this.app.editor) {
        return;
    }

    _pos.copy(this.entity.getPosition());
    _right.copy(this.entity.right).normalize();

    var halfWidth = this.width * 0.5;
    var sphereColor = this._isSelected() ? this._selectedColor : this._unselectedColor;

    // 1. Waypoint marker sphere
    this._drawWireSphere(_pos, 0.1, sphereColor);

    // 2. Width bar across entity's local right axis
    _temp.copy(_right).scale(halfWidth);
    _p1.copy(_pos).add(_temp);
    _p2.copy(_pos).sub(_temp);
    this.app.renderLine(_p1, _p2, this._widthColor);

    // 3. Connecting line to previousWaypoint
    if (this.previousWaypoint) {
        var prevScript = this.previousWaypoint.script && this.previousWaypoint.script.waypointGizmo;
        var prevHalfWidth = prevScript ? prevScript.width * 0.5 : halfWidth;

        _prevPos.copy(this.previousWaypoint.getPosition());
        _prevRight.copy(this.previousWaypoint.right).normalize();

        _temp.copy(_right).scale(prevHalfWidth);
        _p1.copy(_pos).add(_temp);

        _temp.copy(_prevRight).scale(prevHalfWidth);
        _prevP1.copy(_prevPos).add(_temp);

        this.app.renderLine(_p1, _prevP1, this._linkColor);
    }
};