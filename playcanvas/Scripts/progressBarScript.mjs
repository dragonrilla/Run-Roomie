import { Entity, Script, math } from 'playcanvas';

/**
 * A simple progress bar component that adjusts a fill image's width based on a 0-1 progress value.
 */
export class ProgressBar extends Script {
    static scriptName = 'progressBar';

    /**
     * The entity that shows the fill image.
     *
     * @attribute
     * @title Progress Image
     * @type {Entity}
     */
    progressImage;

    /**
     * The maximum width of the fill image.
     *
     * @attribute
     * @title Progress Image Max Width
     * @type {number}
     */
    progressImageMaxWidth;

    /**
     * How fast the bar lerps toward the target progress.
     * @attribute
     * @title Lerp Speed
     * @type {number}
     */
    lerpSpeed = 8;

    initialize() {
        this.setProgress(0);
        this.targetProgress = 0;
        this.currentProgress = 0;
        this.applyProgress(0);
    }

    /**
     * Set progress - value should be between 0 and 1.
     * @param {number} value
     */
    setProgress(value) {
        this.targetProgress = math.clamp(value, 0, 1);
    }

    applyProgress(value) {
        value = math.clamp(value, 0, 1);
        this.progress = value;

        if (!this.progressImage?.element) return;

        const maxWidth = this.progressImageMaxWidth ?? 0;
        this.progressImage.element.width = math.lerp(0, maxWidth, value);

        this.progressImage.element.rect.z = value;
    }

    update(dt) {
        if (this.currentProgress === undefined) {
            this.currentProgress = this.targetProgress ?? 0;
        }

        const t = math.clamp(dt * (this.lerpSpeed ?? 8), 0, 1);
        this.currentProgress = math.lerp(this.currentProgress, this.targetProgress ?? 0, t);
        this.applyProgress(this.currentProgress);
    }
}