import { Script, Entity, Asset, Vec3, Quat } from 'playcanvas';

export class NPCDialogue extends Script {
    static scriptName = 'npcDialogueController';

    /**
     * @attribute
     * @type {string} Interaction prompt for Player 1.
     */
    p1PromptText = '[E] to interact';

    /**
     * @attribute
     * @type {string} Interaction prompt for Player 2.
     */
    p2PromptText = '[O] to interact';

    /**
     * @attribute
     * @type {string} Text shown when maxInteractions is reached.
     */
    exhaustedText = "That's enough for you today.";

    /**
     * @attribute
     * @type {Entity} Text element entity for Player 1 dialogue.
     */
    p1DialogueTextEntity;

    /**
     * @attribute
     * @type {Entity} Text bg entity for Player 1 dialogue.
     */
    p1DialogueTextBox;

    /**
     * @attribute
     * @type {Entity} Text element entity for Player 2 dialogue.
     */
    p2DialogueTextEntity;

    /**
     * @attribute
     * @type {Entity} Text bg entity for Player 1 dialogue.
     */
    p2DialogueTextBox;

    /**
     * @attribute
     * @type {Entity} Optional stats bar entity for Player 1.
     */
    p1StatsBarEntity;

    /**
     * @attribute
     * @type {Entity} Optional stats bar entity for Player 2.
     */
    p2StatsBarEntity;

    /**
     * @attribute
     * @type {string} Dialogue source mode, fixed or random
     */
    dialogueMode = 'fixed';

    /**
     * @attribute
     * @type {string[]} Lines used when dialogueMode is 'fixed' or 'random'.
     */
    fixedLines = ['Yo ho! Free bagels today! Eat up!'];

    /**
     * @attribute
     * @type {Asset} JSON or text asset for scripted conversations.
     */
    dialogueAsset;

    /**
     * @attribute
     * @type {number} Progress points added per interaction (0 = no points).
     */
    progressAmount = 0;

    /**
     * @attribute
     * @type {boolean} Loop conversation script when it reaches the end.
     */
    loopConversation = true;

    /**
     * @attribute
     * @type {number} Interaction limit (0 = unlimited).
     */
    maxInteractions = 3;

    /**
     * @attribute
     * @type {number} Auto-hide timer in seconds (0 = stay visible).
     */
    hideAfterSeconds = 0;

    /**
     * @attribute
     * @type {Entity} Player 1 entity for facing and movement lock.
     */
    p1Entity;

    /**
     * @attribute
     * @type {Entity} Player 2 entity for facing and movement lock.
     */
    p2Entity;

    /**
     * @attribute
     * @type {boolean} Smoothly rotate NPC to face the active player during conversation.
     */
    facePlayerDuringConvo = true;

    /**
     * @attribute
     * @type {number} Rotation interpolation speed.
     */
    turnSpeed = 8;

    /**
     * @attribute
     * @type {string} Message shown to the other player if NPC is busy.
     */
    busyText = 'Hold on, I am talking to someone else.';

    /**
     * @attribute
     * @type {boolean} Lock active player movement during conversation.
     */
    lockPlayerMovement = false;

    /**
     * @attribute
     * @type {string} Script name on player entity used for movement locking.
     */
    playerMovementScriptName = 'characterController';

    initialize() {
        this.interactCount = 0;
        this.fixedIndex = 0;
        this.scriptLines = [];
        this.scriptIndex = 0;
        this._hideTimers = { 1: 0, 2: 0 };

        this._loadDialogueAsset();

        this._setDialogueBoxVisible(1, false);
        this._setDialogueBoxVisible(2, false);

        if (this.dialogueAsset) {
            this.dialogueAsset.on('load', this._loadDialogueAsset, this);
        }

        this.on('destroy', () => {
            if (this.dialogueAsset) {
                this.dialogueAsset.off('load', this._loadDialogueAsset, this);
            }
            this.endConversation();
        });

        this.activePlayerNum = null; // null | 1 | 2
        this._defaultRotation = this.entity.getRotation().clone();
        this._tmpNpcPos = new Vec3();
        this._tmpTargetPos = new Vec3();
        this._tmpLookDir = new Vec3();
        this._targetQuat = new Quat();
    }

    update(dt) {
        for (const playerNum of [1, 2]) {
            if (this._hideTimers[playerNum] > 0) {
                this._hideTimers[playerNum] -= dt;
                if (this._hideTimers[playerNum] <= 0) {
                    this._setDialogueText(playerNum, '');
                    if (this.activePlayerNum === playerNum) {
                        this.endConversation();
                    }
                }
            }
        }

        if (this.facePlayerDuringConvo && this.activePlayerNum !== null) {
            const target = this._getPlayerEntity(this.activePlayerNum);
            if (target) {
                this._faceEntity(target, dt);
            }
        }
    }

    message(playerNum = 1) {
        if (this.maxInteractions > 0 && this.interactCount >= this.maxInteractions) {
            return this.exhaustedText;
        }
        return playerNum === 2 ? this.p2PromptText : this.p1PromptText;
    }

    interact(playerOrNum = 1) {

        const playerNum = typeof playerOrNum === 'object' && playerOrNum !== null
            ? (playerOrNum.playerNum ?? 1)
            : playerOrNum;
        const playerObj = typeof playerOrNum === 'object' && playerOrNum !== null
            ? playerOrNum
            : null;

        if (this.activePlayerNum !== null && this.activePlayerNum !== playerNum) {
            this._setDialogueText(playerNum, this.busyText);
            if (this.hideAfterSeconds > 0) {
                this._hideTimers[playerNum] = this.hideAfterSeconds;
            }
            return this.busyText;
        }

        if (this.activePlayerNum === null) {
            this.activePlayerNum = playerNum;
            if (this.lockPlayerMovement) {
                this._setPlayerMovementEnabled(playerNum, false);
            }
        }

        let outputText = '';
        let convoEnded = false;

        if (this.maxInteractions > 0 && this.interactCount >= this.maxInteractions) {
            outputText = this.exhaustedText;
            convoEnded = true;
        } else {
            this.interactCount++;
            outputText = this._nextDialogueLine();
            this._incrementPlayerStats(playerNum, playerObj);
        }

        this._setDialogueText(playerNum, outputText);

        if (convoEnded) {
            this.endConversation();
        } else if (this.hideAfterSeconds > 0) {
            this._hideTimers[playerNum] = this.hideAfterSeconds;
        }

        return outputText;
    }

    endConversation() {
        if (this.activePlayerNum !== null) {
            if (this.lockPlayerMovement) {
                this._setPlayerMovementEnabled(this.activePlayerNum, true);
            }
            this.activePlayerNum = null;
        }
    }

    _getPlayerEntity(playerNum) {
        return playerNum === 2 ? this.p2Entity : this.p1Entity;
    }

    _setPlayerMovementEnabled(playerNum, enabled) {
        const playerEntity = this._getPlayerEntity(playerNum);
        const scriptName = this.playerMovementScriptName;
        const moveScript = scriptName ? playerEntity?.script?.[scriptName] : null;
        if (moveScript) {
            moveScript.enabled = enabled;
        }
    }

    _nextDialogueLine() {
        if (this.dialogueMode === 'scriptAsset' && this.scriptLines.length > 0) {
            const entry = this.scriptLines[this.scriptIndex];
            if (this.scriptIndex < this.scriptLines.length - 1) {
                this.scriptIndex++;
            } else if (this.loopConversation) {
                this.scriptIndex = 0;
            }
            return entry.speaker ? `${entry.speaker}: ${entry.line}` : entry.line;
        }

        const lines = this.fixedLines && this.fixedLines.length > 0
            ? this.fixedLines
            : ['...'];

        if (this.dialogueMode === 'random') {
            return lines[Math.floor(Math.random() * lines.length)];
        }

        const line = lines[this.fixedIndex % lines.length];
        this.fixedIndex++;
        return line;
    }

    _loadDialogueAsset() {
        this.scriptLines = [];
        this.scriptIndex = 0;

        const asset = this.dialogueAsset;
        if (!asset) return;

        if (asset.type === 'json' && Array.isArray(asset.data)) {
            this.scriptLines = asset.data
                .filter(item => item && typeof item.line === 'string')
                .map(item => ({
                    speaker: typeof item.speaker === 'string' ? item.speaker : '',
                    line: item.line
                }));
            return;
        }

        const rawText = typeof asset.data === 'string' ? asset.data : asset.resource;
        if (typeof rawText === 'string') {
            this.scriptLines = rawText
                .split(/\r?\n/)
                .map(l => l.trim())
                .filter(Boolean)
                .map(line => {
                    const colonIdx = line.indexOf(':');
                    if (colonIdx > 0 && colonIdx < 24) {
                        return {
                            speaker: line.slice(0, colonIdx).trim(),
                            line: line.slice(colonIdx + 1).trim()
                        };
                    }
                    return { speaker: '', line };
                });
        }
    }

   _setDialogueBoxVisible(playerNum, visible) {
        const box = playerNum === 2 ? this.p2DialogueTextBox : this.p1DialogueTextBox;
        if (box) {
            box.enabled = Boolean(visible);
        }
    }

    _setDialogueText(playerNum, text) {
        const target = playerNum === 2 ? this.p2DialogueTextEntity : this.p1DialogueTextEntity;
        if (target && target.element) {
            target.element.text = text;
        }
        // Show box when there is text, hide when cleared
        this._setDialogueBoxVisible(playerNum, Boolean(text && text.length > 0));
    }

    _incrementPlayerStats(playerNum, playerObj) {
        const amount = Number(this.progressAmount) || 0;
        if (amount === 0) return;

        const statsBar =
            playerObj?.statsBar ??
            (playerNum === 2 ? this.p2StatsBarEntity : this.p1StatsBarEntity);

        const uiStats = statsBar?.script?.uiStats;
        if (uiStats && typeof uiStats.setValue === 'function') {
            const current = typeof uiStats.value === 'number' ? uiStats.value : 0;
            uiStats.setValue(current + amount);
        }
    }

    _faceEntity(targetEntity, dt) {
        this.entity.getPosition(this._tmpNpcPos);
        targetEntity.getPosition(this._tmpTargetPos);

        this._tmpTargetPos.y = this._tmpNpcPos.y;
        this._tmpLookDir.sub2(this._tmpTargetPos, this._tmpNpcPos);

        if (this._tmpLookDir.lengthSq() < 0.0001) return;

        const targetYaw = Math.atan2(this._tmpLookDir.x, this._tmpLookDir.z) * (180 / Math.PI);
        this._targetQuat.setFromEulerAngles(0, targetYaw, 0);

        const currentRot = this.entity.getRotation();
        currentRot.slerp(currentRot, this._targetQuat, Math.min(1, dt * this.turnSpeed));
        this.entity.setRotation(currentRot);
    }
}