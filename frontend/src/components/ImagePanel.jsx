import { useEffect, useRef, useState } from 'react';
import { annotateImage, listImages, loadImageObjectUrl, uploadImage } from '../api';

function AuthImage({ id, version }) {
    const [src, setSrc] = useState('');

    useEffect(function () {
        let cancelled = false;
        let objectUrl = '';
        loadImageObjectUrl(id)
            .then(function (url) {
                if (cancelled) {
                    URL.revokeObjectURL(url);
                    return;
                }
                objectUrl = url;
                setSrc(url);
            })
            .catch(function () {});
        return function () {
            cancelled = true;
            if (objectUrl !== '') {
                URL.revokeObjectURL(objectUrl);
            }
        };
    }, [id, version]);

    if (src === '') {
        return null;
    }
    return <img src={src} alt="Journalbild" />;
}

export default function ImagePanel({ patientId, practitionerId, canEdit }) {
    const canvasRef = useRef(null);
    const imageRef = useRef(null);
    const drawing = useRef(false);
    const strokesRef = useRef([]);
    const textsRef = useRef([]);

    const [images, setImages] = useState([]);
    const [selectedId, setSelectedId] = useState('');
    const [file, setFile] = useState(null);
    const [mode, setMode] = useState('draw');
    const [color, setColor] = useState('#d92d20');
    const [width, setWidth] = useState(4);
    const [text, setText] = useState('');
    const [textSize, setTextSize] = useState(28);
    const [strokes, setStrokes] = useState([]);
    const [texts, setTexts] = useState([]);
    const [info, setInfo] = useState('');
    const [version, setVersion] = useState(0);

    useEffect(function () {
        listImages(patientId)
            .then(function (list) { setImages(list); })
            .catch(function () { setInfo('Kunde inte hämta bilder'); });
    }, [patientId, version]);

    useEffect(function () {
        if (selectedId === '') {
            return;
        }
        let cancelled = false;
        let objectUrl = '';
        loadImageObjectUrl(selectedId)
            .then(function (url) {
                if (cancelled) {
                    URL.revokeObjectURL(url);
                    return;
                }
                objectUrl = url;
                const img = new Image();
                img.onload = function () {
                    imageRef.current = img;
                    paint(img, strokes, texts);
                };
                img.src = url;
            })
            .catch(function () { setInfo('Kunde inte hämta bilden'); });
        return function () {
            cancelled = true;
            if (objectUrl !== '') {
                URL.revokeObjectURL(objectUrl);
            }
        };
    }, [selectedId, version]);

    function paint(img, nextStrokes, nextTexts) {
        const canvas = canvasRef.current;
        if (canvas === null || img === null) {
            return;
        }
        const ctx = canvas.getContext('2d');
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        ctx.drawImage(img, 0, 0);
        for (let i = 0; i < nextStrokes.length; i++) {
            const stroke = nextStrokes[i];
            ctx.strokeStyle = stroke.color;
            ctx.lineWidth = stroke.width;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.beginPath();
            ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
            for (let j = 1; j < stroke.points.length; j++) {
                ctx.lineTo(stroke.points[j].x, stroke.points[j].y);
            }
            ctx.stroke();
        }
        for (let i = 0; i < nextTexts.length; i++) {
            const item = nextTexts[i];
            ctx.fillStyle = item.color;
            ctx.font = item.size + 'px sans-serif';
            ctx.fillText(item.text, item.x, item.y);
        }
    }

    function pointFromEvent(event) {
        const canvas = canvasRef.current;
        const rect = canvas.getBoundingClientRect();
        return {
            x: (event.clientX - rect.left) * (canvas.width / rect.width),
            y: (event.clientY - rect.top) * (canvas.height / rect.height),
        };
    }

    function onPointerDown(event) {
        if (!canEdit || selectedId === '') {
            return;
        }
        const point = pointFromEvent(event);
        if (mode === 'text') {
            if (text.trim() === '') {
                setInfo('Skriv texten innan du placerar den');
                return;
            }
            const nextTexts = textsRef.current.concat([{
                x: point.x,
                y: point.y,
                text: text,
                color: color,
                size: Number(textSize),
            }]);
            textsRef.current = nextTexts;
            setTexts(nextTexts);
            setInfo('');
            paint(imageRef.current, strokesRef.current, nextTexts);
            return;
        }
        drawing.current = true;
        const nextStrokes = strokesRef.current.concat([{
            color: color,
            width: Number(width),
            points: [point],
        }]);
        strokesRef.current = nextStrokes;
        setStrokes(nextStrokes);
        paint(imageRef.current, nextStrokes, textsRef.current);
    }

    function onPointerMove(event) {
        if (!drawing.current) {
            return;
        }
        const point = pointFromEvent(event);
        const nextStrokes = strokesRef.current.slice();
        const current = nextStrokes[nextStrokes.length - 1];
        const updated = {
            color: current.color,
            width: current.width,
            points: current.points.concat([point]),
        };
        nextStrokes[nextStrokes.length - 1] = updated;
        strokesRef.current = nextStrokes;
        setStrokes(nextStrokes);
        paint(imageRef.current, nextStrokes, textsRef.current);
    }

    function onPointerUp() {
        drawing.current = false;
    }

    async function handleUpload(event) {
        event.preventDefault();
        setInfo('');
        if (file === null) {
            setInfo('Välj en bild');
            return;
        }
        try {
            const saved = await uploadImage(file, patientId, practitionerId);
            setFile(null);
            setSelectedId(saved.id);
            strokesRef.current = [];
            textsRef.current = [];
            setStrokes([]);
            setTexts([]);
            setVersion(version + 1);
            setInfo('Bild sparad');
        } catch (err) {
            setInfo('Kunde inte spara bilden');
        }
    }

    async function handleSaveDrawing() {
        setInfo('');
        try {
            await annotateImage(selectedId, {
                practitionerId: practitionerId,
                strokes: strokesRef.current,
                texts: textsRef.current,
            });
            strokesRef.current = [];
            textsRef.current = [];
            setStrokes([]);
            setTexts([]);
            setVersion(version + 1);
            setInfo('Ritning och text sparade i bilden');
        } catch (err) {
            setInfo('Kunde inte ändra bilden');
        }
    }

    function selectImage(id) {
        setSelectedId(id);
        strokesRef.current = [];
        textsRef.current = [];
        setStrokes([]);
        setTexts([]);
        setInfo('');
    }

    const thumbs = [];
    if (images.length === 0) {
        thumbs.push(<p className="info" key="empty">Inga bilder.</p>);
    } else {
        for (let i = 0; i < images.length; i++) {
            const image = images[i];
            let buttonClass = '';
            if (image.id === selectedId) {
                buttonClass = 'active';
            }
            thumbs.push(
                <button type="button" className={buttonClass} key={image.id} onClick={function () { selectImage(image.id); }}>
                    <AuthImage id={image.id} version={version} />
                </button>
            );
        }
    }

    let editor = null;
    if (selectedId !== '') {
        let tools = null;
        if (canEdit) {
            tools = (
                <div className="stack">
                    <div className="tool-row">
                        <button type="button" className={mode === 'draw' ? 'active' : 'secondary'} onClick={function () { setMode('draw'); }}>Rita</button>
                        <button type="button" className={mode === 'text' ? 'active' : 'secondary'} onClick={function () { setMode('text'); }}>Text</button>
                        <input type="color" value={color} onChange={function (e) { setColor(e.target.value); }} />
                        <input type="number" min="1" max="40" value={width} onChange={function (e) { setWidth(e.target.value); }} />
                    </div>
                    <input placeholder="Text som läggs in i bilden" value={text} onChange={function (e) { setText(e.target.value); }} />
                    <input type="number" min="8" max="96" value={textSize} onChange={function (e) { setTextSize(e.target.value); }} />
                    <button type="button" onClick={handleSaveDrawing}>Spara ritning och text</button>
                </div>
            );
        }
        editor = (
            <div className="stack">
                <canvas
                    ref={canvasRef}
                    className="image-canvas"
                    onPointerDown={onPointerDown}
                    onPointerMove={onPointerMove}
                    onPointerUp={onPointerUp}
                    onPointerLeave={onPointerUp}
                />
                {tools}
            </div>
        );
    }

    let uploadForm = null;
    if (canEdit) {
        uploadForm = (
            <form className="stack" onSubmit={handleUpload}>
                <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={function (e) { setFile(e.target.files[0] || null); }} />
                <button type="submit">Ladda upp bild</button>
            </form>
        );
    }

    let infoBox = null;
    if (info !== '') {
        infoBox = <p className="info">{info}</p>;
    }

    return (
        <section className="stack">
            <h3>Bilder</h3>
            {infoBox}
            <div className="image-grid">{thumbs}</div>
            {editor}
            {uploadForm}
        </section>
    );
}
