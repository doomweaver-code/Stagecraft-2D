/* Neon Rain: original, sample-free adaptive score. Load before the game's script.
   Call init() from a user gesture, then setScene(name). All other calls are safe
   before initialization. Volume and mute also persist across initialization. */
(function (root) {
    'use strict';

    var context = null, master, compressor, noiseBuffer, impulseBuffer, effects;
    var active = null, retiring = [], timer = null;
    var requestedScene = 'title', jukebox = false, muted = false, volume = 0.7;
    var lastEffect = {}, FADE = 1.5, EPS = 0.0001;
    var PI2 = Math.PI * 2;

    // Eight-bar voicings and authored phrases share a recurring falling motif.
    // Melody entries are [sixteenth, MIDI pitch, length in sixteenths, velocity].
    var scores = {
        title: {
            bpm: 84, level: 0.77, pad: 0.034, lead: 'reed', swing: 0,
            chords: [
                [45, 52, 55, 59, 62], [41, 48, 52, 57, 59],
                [48, 55, 59, 62, 64], [43, 50, 53, 57, 62],
                [45, 52, 55, 59, 64], [41, 48, 52, 55, 59],
                [38, 45, 53, 57, 60], [40, 47, 56, 59, 62]
            ],
            melody: [
                [[2, 76, 3], [6, 74, 2], [9, 71, 3], [14, 69, 2]],
                [[0, 72, 5], [8, 71, 2], [11, 69, 4]],
                [[2, 67, 3], [6, 71, 2], [10, 74, 5]],
                [[0, 69, 3], [5, 67, 2], [8, 65, 5]],
                [[2, 76, 3], [6, 79, 2], [9, 78, 2], [12, 76, 3]],
                [[0, 72, 4], [6, 71, 2], [10, 69, 5]],
                [[2, 69, 3], [6, 72, 2], [10, 74, 4]],
                [[0, 71, 5], [8, 68, 3], [13, 71, 2]]
            ]
        },
        apartment: {
            bpm: 72, level: 0.67, pad: 0.023, lead: 'piano', swing: 0.13,
            chords: [
                [45, 55, 59, 64], [50, 57, 60, 64],
                [43, 53, 59, 64], [48, 55, 59, 62],
                [41, 52, 57, 59], [47, 53, 57, 62],
                [40, 50, 56, 62], [45, 55, 59, 64]
            ],
            melody: [
                [[0, 76, 3], [5, 71, 2], [9, 69, 5]],
                [[3, 72, 3], [8, 69, 3], [13, 64, 2]],
                [[1, 71, 4], [8, 69, 2], [12, 67, 3]],
                [[2, 64, 3], [7, 67, 2], [11, 74, 4]],
                [[0, 72, 5], [9, 71, 2], [13, 69, 2]],
                [[3, 65, 3], [8, 69, 2], [12, 74, 3]],
                [[1, 71, 3], [6, 68, 3], [11, 64, 4]],
                [[0, 69, 7], [11, 71, 2], [14, 72, 2]]
            ]
        },
        street: {
            bpm: 100, level: 0.74, pad: 0.025, lead: 'pluck', swing: 0,
            chords: [
                [38, 45, 53, 57, 64], [34, 41, 50, 53, 57],
                [41, 48, 56, 60, 65], [36, 43, 52, 55, 62],
                [38, 45, 53, 57, 60], [34, 41, 50, 53, 60],
                [31, 38, 46, 53, 57], [33, 40, 49, 55, 58]
            ],
            melody: [
                [[0, 77, 2], [3, 76, 1], [6, 72, 2], [12, 69, 3]],
                [[2, 74, 3], [8, 72, 2], [14, 69, 2]],
                [[0, 72, 3], [6, 68, 2], [10, 65, 4]],
                [[2, 67, 2], [6, 72, 2], [11, 74, 3]],
                [[0, 77, 3], [6, 81, 2], [10, 79, 2], [14, 77, 2]],
                [[2, 74, 3], [8, 72, 2], [12, 69, 3]],
                [[0, 70, 4], [7, 69, 2], [12, 65, 3]],
                [[2, 64, 3], [8, 61, 2], [12, 69, 3]]
            ]
        },
        bar: {
            bpm: 112, level: 0.78, pad: 0.034, lead: 'synth', swing: 0,
            chords: [
                [42, 49, 57, 61, 68], [38, 45, 54, 57, 61],
                [45, 52, 56, 61, 64], [40, 47, 56, 59, 66],
                [42, 49, 57, 61, 64], [38, 45, 54, 57, 64],
                [47, 54, 57, 61, 66], [37, 44, 53, 59, 63]
            ],
            melody: [
                [[0, 73, 2], [3, 76, 2], [6, 80, 2], [10, 78, 2], [14, 76, 2]],
                [[0, 73, 4], [6, 69, 2], [10, 66, 4]],
                [[0, 76, 2], [3, 80, 2], [6, 81, 3], [12, 80, 3]],
                [[0, 78, 3], [6, 76, 2], [10, 71, 3], [14, 73, 2]],
                [[0, 80, 3], [6, 85, 3], [12, 83, 3]],
                [[0, 81, 3], [5, 78, 2], [8, 76, 3], [13, 73, 2]],
                [[0, 78, 4], [6, 76, 2], [10, 73, 4]],
                [[0, 75, 3], [6, 73, 2], [10, 68, 3], [14, 72, 2]]
            ]
        },
        lab: {
            bpm: 68, level: 0.65, pad: 0.024, lead: 'bell', swing: 0,
            chords: [
                [38, 45, 53, 57], [38, 46, 52, 57],
                [34, 41, 50, 57], [33, 40, 49, 55],
                [38, 45, 53, 64], [31, 38, 46, 57],
                [34, 41, 52, 57], [33, 40, 49, 58]
            ],
            melody: [
                [[2, 77, 5]], [[10, 76, 4]], [[4, 74, 5]], [[9, 73, 4]],
                [[1, 81, 4], [11, 77, 3]], [[6, 74, 6]],
                [[3, 76, 4]], [[8, 73, 5]]
            ]
        },
        end: {
            bpm: 86, level: 0.75, pad: 0.031, lead: 'piano', swing: 0,
            chords: [
                [48, 55, 59, 64, 67], [43, 50, 59, 62, 69],
                [45, 52, 55, 59, 64], [41, 48, 57, 60, 64],
                [48, 55, 59, 62, 67], [43, 50, 55, 59, 64],
                [41, 48, 55, 57, 64], [43, 50, 55, 59, 62]
            ],
            melody: [
                [[0, 76, 3], [4, 74, 2], [8, 72, 5]],
                [[0, 74, 3], [6, 79, 3], [12, 78, 3]],
                [[0, 76, 5], [8, 71, 2], [12, 72, 3]],
                [[0, 69, 3], [5, 72, 2], [8, 76, 6]],
                [[0, 79, 3], [4, 83, 3], [8, 84, 6]],
                [[0, 83, 3], [5, 79, 2], [8, 74, 5]],
                [[0, 76, 3], [5, 72, 2], [8, 69, 5]],
                [[0, 71, 3], [5, 74, 2], [8, 79, 5], [14, 74, 2]]
            ]
        }
    };

    function hz(note) { return 440 * Math.pow(2, (note - 69) / 12); }
    function gain(value) {
        var node = context.createGain();
        node.gain.value = value;
        return node;
    }
    function filter(type, frequency, q) {
        var node = context.createBiquadFilter();
        node.type = type;
        node.frequency.value = frequency;
        node.Q.value = q || 0.7;
        return node;
    }
    function ramp(param, value, duration) {
        var now = context.currentTime;
        if (typeof param.cancelAndHoldAtTime === 'function') {
            param.cancelAndHoldAtTime(now);
        } else {
            var previous = param.value;
            param.cancelScheduledValues(now);
            param.setValueAtTime(previous, now);
        }
        param.linearRampToValueAtTime(value, now + duration);
    }
    function disposeVoice(layer, voice) {
        if (voice.dead) { return; }
        voice.dead = true;
        voice.sources.forEach(function (source) {
            source.onended = null;
            try { source.stop(); } catch (ignore) { /* Already stopped. */ }
            source.disconnect();
        });
        voice.nodes.forEach(function (node) { node.disconnect(); });
        var index = layer.voices.indexOf(voice);
        if (index >= 0) { layer.voices.splice(index, 1); }
    }
    function own(layer, sources, nodes, start, duration) {
        if (layer.voices.length >= 180) { disposeVoice(layer, layer.voices[0]); }
        var voice = { sources: sources, nodes: nodes, dead: false };
        layer.voices.push(voice);
        sources[0].onended = function () { disposeVoice(layer, voice); };
        sources.forEach(function (source) {
            // Random offsets decorrelate the shared noise buffer without copies.
            if (source.buffer) { source.start(start, Math.random() * 2); }
            else { source.start(start); }
            if (duration !== undefined) { source.stop(start + duration); }
        });
    }
    function envelope(node, time, duration, level, attack, release) {
        node.gain.setValueAtTime(EPS, time);
        node.gain.exponentialRampToValueAtTime(Math.max(EPS, level), time + attack);
        node.gain.setTargetAtTime(Math.max(EPS, level * 0.62), time + attack, 0.12);
        node.gain.setValueAtTime(Math.max(EPS, level * 0.6), time + duration);
        node.gain.exponentialRampToValueAtTime(EPS, time + duration + release);
    }
    function note(layer, destination, kind, pitch, time, duration, level, pan) {
        var amp = gain(0), sources = [], nodes = [amp];
        var cutoff = kind === 'bass' ? 580 : kind === 'pad' ? 1650 :
            kind === 'reed' ? 1350 : kind === 'synth' ? 3200 : 2400;
        var tone = filter('lowpass', cutoff, kind === 'reed' ? 2.4 : 0.7);
        nodes.push(tone);
        tone.connect(amp);
        var out = amp;
        if (context.createStereoPanner) {
            out = context.createStereoPanner();
            out.pan.value = pan || 0;
            amp.connect(out);
            nodes.push(out);
        }
        out.connect(destination);
        var count = kind === 'pad' || kind === 'synth' ? 2 : 1;
        for (var i = 0; i < count; i++) {
            var oscillator = context.createOscillator();
            oscillator.type = kind === 'piano' || kind === 'bell' ? 'sine' :
                kind === 'pluck' ? 'triangle' : 'sawtooth';
            oscillator.frequency.setValueAtTime(hz(pitch), time);
            oscillator.detune.value = count === 2 ? (i ? 6 : -6) : 0;
            oscillator.connect(tone);
            sources.push(oscillator);
        }
        if (kind === 'piano' || kind === 'bell') {
            var overtone = context.createOscillator(), partial = gain(0);
            overtone.type = 'sine';
            overtone.frequency.value = hz(pitch) * (kind === 'bell' ? 2.003 : 3);
            partial.gain.setValueAtTime(kind === 'bell' ? 0.3 : 0.22, time);
            partial.gain.exponentialRampToValueAtTime(EPS, time + Math.max(0.1, duration));
            overtone.connect(partial);
            partial.connect(tone);
            sources.push(overtone);
            nodes.push(partial);
        }
        if (kind === 'reed') {
            var vibrato = context.createOscillator(), depth = gain(0);
            vibrato.frequency.value = 5.1;
            depth.gain.setValueAtTime(0, time);
            depth.gain.linearRampToValueAtTime(11, time + 0.28);
            vibrato.connect(depth);
            depth.connect(sources[0].detune);
            sources.push(vibrato);
            nodes.push(depth);
            tone.frequency.setValueAtTime(800, time);
            tone.frequency.linearRampToValueAtTime(1800, time + 0.13);
            tone.frequency.linearRampToValueAtTime(1100, time + duration);
        }
        if (kind === 'bass' || kind === 'pluck' || kind === 'synth') {
            tone.frequency.setValueAtTime(cutoff * 1.8, time);
            tone.frequency.exponentialRampToValueAtTime(cutoff * 0.55, time + Math.max(0.08, duration));
        }
        var attack = kind === 'pad' ? 0.5 : kind === 'reed' ? 0.055 : 0.008;
        var release = kind === 'pad' ? 1.1 : kind === 'bell' ? 1.5 : 0.19;
        duration = Math.max(duration, attack + 0.025);
        envelope(amp, time, duration, level / count, attack, release);
        own(layer, sources, nodes, time, duration + release + 0.025);
    }
    function noise(layer, destination, time, duration, level, frequency, type, pan) {
        var source = context.createBufferSource(), tone = filter(type || 'bandpass', frequency);
        var amp = gain(0), nodes = [tone, amp];
        source.buffer = noiseBuffer;
        source.loop = true;
        source.connect(tone);
        tone.connect(amp);
        envelope(amp, time, duration * 0.3, level, 0.004, duration * 0.7);
        if (context.createStereoPanner && pan) {
            var position = context.createStereoPanner();
            position.pan.value = pan;
            amp.connect(position);
            position.connect(destination);
            nodes.push(position);
        } else { amp.connect(destination); }
        own(layer, [source], nodes, time, duration + 0.02);
    }
    function kick(layer, time, level, frequency) {
        var source = context.createOscillator(), amp = gain(0);
        source.frequency.setValueAtTime(frequency || 125, time);
        source.frequency.exponentialRampToValueAtTime(43, time + 0.15);
        source.connect(amp);
        amp.connect(layer.music);
        envelope(amp, time, 0.022, level, 0.003, 0.23);
        own(layer, [source], [amp], time, 0.29);
    }
    function makeBuffers() {
        noiseBuffer = context.createBuffer(1, context.sampleRate * 4, context.sampleRate);
        var data = noiseBuffer.getChannelData(0);
        for (var i = 0; i < data.length; i++) { data[i] = Math.random() * 2 - 1; }
        impulseBuffer = context.createBuffer(2, Math.floor(context.sampleRate * 2.6), context.sampleRate);
        for (var channel = 0; channel < 2; channel++) {
            data = impulseBuffer.getChannelData(channel);
            for (i = 0; i < data.length; i++) {
                var age = i / context.sampleRate;
                data[i] = age < 0.018 ? 0 :
                    (Math.random() * 2 - 1) * Math.pow(1 - age / 2.6, 3) * 0.45;
            }
        }
    }
    function makeLayer(name, isEffects) {
        var bus = gain(isEffects ? 0.85 : 0), music = gain(1);
        var tone = filter('lowpass', 9000), dry = gain(1);
        var reverb = context.createConvolver(), wet = gain(isEffects ? 0.12 : 0.23);
        var delay = context.createDelay(2), feedback = gain(0.24), echo = gain(0.13);
        var echoTone = filter('lowpass', 2300);
        reverb.buffer = impulseBuffer;
        var score = scores[name] || scores.title;
        delay.delayTime.value = 60 / score.bpm * 0.75;
        music.connect(tone);
        tone.connect(dry); dry.connect(bus);
        tone.connect(reverb); reverb.connect(wet); wet.connect(bus);
        tone.connect(delay); delay.connect(echoTone);
        echoTone.connect(feedback); feedback.connect(delay);
        echoTone.connect(echo); echo.connect(bus);
        bus.connect(master);
        var layer = {
            name: name, bus: bus, music: music, ambience: bus, filter: tone,
            dry: dry, wet: wet, echo: echo, score: score, voices: [],
            nodes: [bus, music, tone, dry, reverb, wet, delay, feedback, echo, echoTone],
            next: context.currentTime + 0.045, tick: 0, dead: false, cleanup: null
        };
        if (name === 'bar') { updateJukebox(layer, true); }
        return layer;
    }
    function updateJukebox(layer, immediate) {
        var cutoff = jukebox ? 10000 : 480;
        var level = jukebox ? 1 : 0.3;
        if (immediate) {
            layer.filter.frequency.value = cutoff;
            layer.dry.gain.value = level;
            layer.wet.gain.value = jukebox ? 0.23 : 0.08;
            layer.echo.gain.value = jukebox ? 0.13 : 0.025;
        } else {
            ramp(layer.filter.frequency, cutoff, 0.65);
            ramp(layer.dry.gain, level, 0.65);
            ramp(layer.wet.gain, jukebox ? 0.23 : 0.08, 0.65);
            ramp(layer.echo.gain, jukebox ? 0.13 : 0.025, 0.65);
        }
    }
    function destroyLayer(layer) {
        if (layer.dead) { return; }
        layer.dead = true;
        clearTimeout(layer.cleanup);
        layer.voices.slice().forEach(function (voice) { disposeVoice(layer, voice); });
        layer.nodes.forEach(function (node) { node.disconnect(); });
        var index = retiring.indexOf(layer);
        if (index >= 0) { retiring.splice(index, 1); }
    }
    function bed(layer, frequency, level, type, pan) {
        var source = context.createBufferSource(), tone = filter(type || 'lowpass', frequency);
        var amp = gain(level), lfo = context.createOscillator(), depth = gain(level * 0.12);
        source.buffer = noiseBuffer; source.loop = true;
        source.connect(tone); tone.connect(amp);
        var nodes = [tone, amp, depth];
        if (context.createStereoPanner) {
            var position = context.createStereoPanner();
            position.pan.value = pan || 0;
            amp.connect(position); position.connect(layer.ambience); nodes.push(position);
        } else { amp.connect(layer.ambience); }
        lfo.frequency.value = 0.09 + Math.random() * 0.07;
        lfo.connect(depth); depth.connect(amp.gain);
        own(layer, [source, lfo], nodes, context.currentTime);
    }
    function hum(layer, frequency, level, modulation) {
        var source = context.createOscillator(), amp = gain(level);
        var lfo = context.createOscillator(), depth = gain(modulation || level * 0.12);
        source.frequency.value = frequency;
        lfo.frequency.value = 0.17;
        lfo.connect(depth); depth.connect(amp.gain);
        source.connect(amp); amp.connect(layer.ambience);
        own(layer, [source, lfo], [amp, depth], context.currentTime);
    }
    function ambience(layer) {
        var name = layer.name;
        if (name === 'street' || name === 'title') {
            bed(layer, 2200, name === 'street' ? 0.105 : 0.05, 'lowpass', -0.5);
            bed(layer, 6400, name === 'street' ? 0.047 : 0.018, 'highpass', 0.55);
            bed(layer, 210, 0.035, 'lowpass', 0.15);
            hum(layer, 55, 0.011);
        } else if (name === 'apartment') {
            bed(layer, 780, 0.068, 'lowpass', -0.65);
            bed(layer, 2400, 0.014, 'bandpass', -0.4);
            hum(layer, 55, 0.012); hum(layer, 82.4, 0.004);
        } else if (name === 'bar') {
            bed(layer, 620, 0.025, 'bandpass', 0.45);
            hum(layer, 58, 0.009);
        } else if (name === 'lab') {
            hum(layer, 50, 0.018); hum(layer, 100.3, 0.008);
            bed(layer, 4300, 0.018, 'bandpass', 0.4);
            bed(layer, 260, 0.022, 'lowpass', -0.4);
        } else {
            bed(layer, 1700, 0.024, 'lowpass', -0.5);
            bed(layer, 4200, 0.008, 'highpass', 0.5);
        }
    }
    function siren(layer, time) {
        var source = context.createOscillator(), amp = gain(0);
        var tone = filter('lowpass', 1450), lfo = context.createOscillator(), depth = gain(135);
        source.type = 'triangle'; source.frequency.value = 650;
        lfo.frequency.value = 0.45; lfo.connect(depth); depth.connect(source.frequency);
        source.connect(tone); tone.connect(amp); amp.connect(layer.ambience);
        envelope(amp, time, 3.8, 0.013, 1.4, 2.4);
        own(layer, [source, lfo], [amp, tone, depth], time, 6.25);
    }
    function bubble(layer, time, pitch) {
        var source = context.createOscillator(), amp = gain(0);
        source.frequency.setValueAtTime(pitch, time);
        source.frequency.exponentialRampToValueAtTime(pitch * 2.3, time + 0.1);
        source.connect(amp); amp.connect(layer.ambience);
        envelope(amp, time, 0.025, 0.026, 0.008, 0.11);
        own(layer, [source], [amp], time, 0.16);
    }
    function scheduleTick(layer, tick, time) {
        var score = layer.score, step = tick % 16;
        var bar = Math.floor(tick / 16) % 8, cycle = Math.floor(tick / 128);
        var chord = score.chords[bar], sixteenth = 60 / score.bpm / 4;
        var name = layer.name, beat = step % 4 === 0;
        if (step === 0) {
            chord.slice(1).forEach(function (pitch, index) {
                note(layer, layer.music, 'pad', pitch, time,
                    sixteenth * 15.5, score.pad, (index - 1.5) * 0.3);
            });
        }
        score.melody[bar].forEach(function (event) {
            if (step !== event[0]) { return; }
            var timbre = score.lead;
            // Every second apartment chorus answers the piano with a breathy reed.
            if (name === 'apartment' && cycle % 2 === 1 && bar >= 4) { timbre = 'reed'; }
            var level = name === 'lab' ? 0.026 : timbre === 'reed' ? 0.045 : 0.061;
            note(layer, layer.music, timbre, event[1], time,
                event[2] * sixteenth * 0.85, level * (event[3] || 1), -0.12);
        });
        if (name === 'lab') {
            if (step === 0 || step === 3 || step === 8 || step === 11) {
                kick(layer, time, step % 8 === 0 ? 0.11 : 0.065, 75);
            }
            if (step === 6 || (step === 14 && bar % 2 === 0)) {
                bubble(layer, time, 180 + (bar % 3) * 65);
            }
            if (step === 0 && bar % 2 === 0) {
                note(layer, layer.music, 'bass', chord[0] - 12, time, sixteenth * 28, 0.028);
            }
            return;
        }
        var driving = name === 'bar' || name === 'street';
        var bassSteps = driving ? [0, 3, 6, 8, 10, 14] :
            name === 'apartment' ? [0, 10] : [0, 6, 8, 14];
        if (bassSteps.indexOf(step) >= 0) {
            var bassPitch = chord[0] - (name === 'bar' ? 12 : 0);
            if (step === 6 || step === 14) { bassPitch += 12; }
            else if (step === 10 && driving) { bassPitch += 7; }
            note(layer, layer.music, 'bass', bassPitch, time,
                sixteenth * (driving ? 1.6 : 3.3), driving ? 0.095 : 0.06);
        }
        if (driving && step % 2 === 0) {
            var arp = chord[1 + ((step / 2 + bar) % (chord.length - 1))] + 12;
            note(layer, layer.music, 'pluck', arp, time, sixteenth * 1.2, 0.024, 0.32);
        } else if (name === 'end' && step % 4 === 2) {
            note(layer, layer.music, 'bell', chord[1 + ((step - 2) / 4) % 4] + 12,
                time, sixteenth * 2.1, 0.018, 0.3);
        }
        if (name === 'apartment') {
            if (step === 4 || step === 12) {
                noise(layer, layer.music, time, 0.2, 0.017, 2100, 'bandpass', 0.25);
            }
            return;
        }
        if ((name === 'bar' && beat) ||
                (name === 'street' && [0, 6, 8, 14].indexOf(step) >= 0) ||
                (name === 'title' && (step === 0 || step === 10)) ||
                (name === 'end' && (step === 0 || step === 8))) {
            kick(layer, time, driving ? 0.15 : 0.075);
        }
        if ((driving && (step === 4 || step === 12)) ||
                (!driving && step === 8)) {
            noise(layer, layer.music, time, 0.17, driving ? 0.082 : 0.035, 1800, 'highpass');
            note(layer, layer.music, 'piano', 50, time, 0.04, 0.025);
        }
        if (step % 2 === 0) {
            var open = driving && step === 14;
            noise(layer, layer.music, time, open ? 0.19 : 0.045,
                (step % 4 === 0 ? 0.022 : 0.034) * (driving ? 1 : 0.45),
                7300, 'highpass', 0.25);
        }
        // Environmental events are deterministic and sparse, never busy random notes.
        if (name === 'street' && step === 0 && bar === 3 && cycle % 2 === 0) {
            siren(layer, time);
        }
        if (name === 'street' && step === 0 && bar === 6) {
            noise(layer, layer.ambience, time, 3.2, 0.07, 340, 'lowpass', -0.45);
        }
    }
    function scheduler() {
        timer = null;
        if (!context) { return; }
        if (active && context.state === 'running') {
            var layer = active, interval = 60 / layer.score.bpm / 4;
            // Skip missed notes after throttling/suspend instead of emitting a burst.
            if (layer.next < context.currentTime - 0.1) {
                var skipped = Math.ceil((context.currentTime + 0.025 - layer.next) / interval);
                layer.tick += skipped;
                layer.next += skipped * interval;
            }
            while (layer.next < context.currentTime + 0.18) {
                var swing = layer.tick % 2 ? layer.score.swing * interval : 0;
                scheduleTick(layer, layer.tick++, layer.next + swing);
                layer.next += interval;
            }
        }
        timer = setTimeout(scheduler, 30);
    }
    function setScene(name) {
        if (!Object.prototype.hasOwnProperty.call(scores, name)) { return; }
        requestedScene = name;
        if (!context || (active && active.name === name)) { return; }
        if (active) {
            var old = active;
            retiring.push(old);
            ramp(old.bus.gain, 0, FADE);
            old.cleanup = setTimeout(function () { destroyLayer(old); }, (FADE + 0.2) * 1000);
            // Rapid clicking cannot accumulate arbitrarily many fading graphs.
            while (retiring.length > 3) { destroyLayer(retiring[0]); }
        }
        active = makeLayer(name, false);
        ambience(active);
        ramp(active.bus.gain, active.score.level, FADE);
    }
    function init() {
        try {
            if (!context) {
                var AudioContextClass = root.AudioContext || root.webkitAudioContext;
                if (!AudioContextClass) { return null; }
                context = new AudioContextClass();
                master = gain(muted ? 0 : volume * 0.55);
                compressor = context.createDynamicsCompressor();
                compressor.threshold.value = -16;
                compressor.knee.value = 18;
                compressor.ratio.value = 4;
                compressor.attack.value = 0.006;
                compressor.release.value = 0.25;
                master.connect(compressor); compressor.connect(context.destination);
                makeBuffers();
                effects = makeLayer('effects', true);
                setScene(requestedScene);
                scheduler();
            }
            if (context.state === 'suspended' || context.state === 'interrupted') {
                var resumed = context.resume();
                if (resumed && resumed.catch) { resumed.catch(function () {}); }
            }
            return context;
        } catch (ignore) {
            // Unsupported/blocked audio must never break the point-and-click game.
            if (timer !== null) { clearTimeout(timer); timer = null; }
            if (active) { destroyLayer(active); active = null; }
            if (effects) { destroyLayer(effects); effects = null; }
            retiring.slice().forEach(destroyLayer);
            if (context && context.close) {
                var closed = context.close();
                if (closed && closed.catch) { closed.catch(function () {}); }
            }
            context = null;
            return null;
        }
    }
    function sfx(name) {
        if (!context || !effects || context.state !== 'running' || muted) { return; }
        var now = context.currentTime, time = now + 0.008;
        var cooldown = name === 'blip' ? 0.045 : name === 'step' ? 0.105 : 0.025;
        if (lastEffect[name] !== undefined && now - lastEffect[name] < cooldown) { return; }
        lastEffect[name] = now;
        var out = effects.music;
        function tone(pitch, offset, duration, level, kind) {
            note(effects, out, kind || 'piano', pitch, time + offset, duration, level);
        }
        function hiss(offset, duration, level, frequency, type) {
            noise(effects, out, time + offset, duration, level, frequency, type);
        }
        switch (name) {
        case 'click':
            tone(84, 0, 0.015, 0.035, 'pluck'); break;
        case 'select':
            tone(76, 0, 0.04, 0.043); tone(83, 0.045, 0.06, 0.033); break;
        case 'pickup':
            [72, 76, 79, 84].forEach(function (pitch, i) { tone(pitch, i * 0.065, 0.12, 0.065); });
            break;
        case 'step':
            var variation = Math.random();
            if (requestedScene === 'lab') {
                hiss(0, 0.07, 0.065, 1600, 'bandpass');
                tone(46 + variation * 4, 0, 0.025, 0.047, 'bell');
            } else if (requestedScene === 'street') {
                hiss(0, 0.13, 0.11, 1050 + variation * 800, 'lowpass');
                hiss(0.035, 0.16, 0.035, 4300, 'highpass');
                tone(36 + variation * 3, 0, 0.025, 0.035);
            } else if (requestedScene === 'bar') {
                hiss(0, 0.075, 0.072, 650, 'lowpass');
                hiss(0.06, 0.08, 0.025, 1800, 'bandpass');
            } else {
                tone(41 + variation * 5, 0, 0.028, 0.075);
                hiss(0, 0.055, 0.046, 520, 'lowpass');
            }
            break;
        case 'door':
            hiss(0, 0.48, 0.075, 480, 'bandpass');
            tone(38, 0.04, 0.2, 0.04, 'bass');
            hiss(0.4, 0.08, 0.12, 650, 'lowpass'); break;
        case 'beep':
            tone(81, 0, 0.055, 0.047); tone(88, 0, 0.05, 0.019); break;
        case 'granted':
            [72, 76, 79, 84].forEach(function (pitch, i) { tone(pitch, i * 0.09, 0.16, 0.065); });
            break;
        case 'denied':
            tone(45, 0, 0.16, 0.08, 'synth');
            tone(46, 0, 0.16, 0.045, 'synth');
            tone(43, 0.22, 0.2, 0.075, 'synth'); break;
        case 'terminal':
            tone(88, 0, 0.035, 0.035, 'pluck');
            tone(81, 0.055, 0.05, 0.035, 'pluck');
            tone(85, 0.12, 0.09, 0.028); break;
        case 'pod':
            hiss(0, 1.35, 0.16, 3800, 'highpass');
            hiss(0.2, 1.5, 0.1, 420, 'lowpass');
            tone(33, 0.1, 0.8, 0.065, 'bass');
            tone(40, 0.9, 0.16, 0.04, 'bell'); break;
        case 'splash':
            hiss(0, 0.23, 0.23, 950, 'lowpass');
            hiss(0.06, 0.68, 0.12, 3100, 'bandpass');
            [0.17, 0.26, 0.4, 0.55].forEach(function (offset, i) {
                bubble(effects, time + offset, 440 - i * 65);
            });
            break;
        case 'blip':
            tone(71 + Math.floor(Math.random() * 3), 0, 0.012, 0.016, 'pluck'); break;
        case 'success':
            [72, 76, 79, 83, 84].forEach(function (pitch, i) {
                tone(pitch, i * 0.11, i === 4 ? 0.65 : 0.15, 0.073);
            });
            [48, 55, 64].forEach(function (pitch) { tone(pitch, 0.44, 0.7, 0.04, 'pad'); });
            break;
        }
    }
    function setMuted(value) {
        muted = !!value;
        if (master && context) { ramp(master.gain, muted ? 0 : volume * 0.55, 0.06); }
        return muted;
    }
    function setJukebox(value) {
        jukebox = !!value;
        if (active && active.name === 'bar') { updateJukebox(active, false); }
        return jukebox;
    }
    var api = {
        init: init,
        setScene: setScene,
        sfx: sfx,
        setJukebox: setJukebox,
        setMuted: setMuted,
        toggleMute: function () { return setMuted(!muted); },
        setVolume: function (value) {
            if (typeof value !== 'number' || !isFinite(value)) { return volume; }
            volume = Math.max(0, Math.min(1, value));
            if (master && context) { ramp(master.gain, muted ? 0 : volume * 0.55, 0.06); }
            return volume;
        }
    };
    Object.defineProperty(api, 'jukebox', { enumerable: true, get: function () { return jukebox; } });
    root.NeonAudio = root.GameAudio = api;
}(typeof window !== 'undefined' ? window : this));

