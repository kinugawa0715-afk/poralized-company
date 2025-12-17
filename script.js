document.addEventListener('DOMContentLoaded', () => {
    
    // 1. Lenis (スムーズスクロール) - 設定はそのまま
    const lenis = new Lenis({
        duration: 0.8,
        easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        smooth: true,
        smoothTouch: false
    });
    function raf(time) {
        lenis.raf(time);
        requestAnimationFrame(raf);
    }
    requestAnimationFrame(raf);

    // 2. GSAP設定
    gsap.registerPlugin(ScrollTrigger);

    // 文字分割関数
    const splitTextToChars = (selector) => {
        const elements = document.querySelectorAll(selector);
        elements.forEach(element => {
            const nodes = Array.from(element.childNodes);
            let newHtml = '';
            nodes.forEach(node => {
                if (node.nodeType === 3) {
                    const text = node.textContent;
                    const chars = text.split('').map(char => {
                        if (char.trim() === '') return ' '; 
                        return `<span class="char" style="display:inline-block; opacity:0; filter:blur(10px); will-change:transform, opacity;">${char}</span>`;
                    }).join('');
                    newHtml += chars;
                } else {
                    newHtml += node.outerHTML;
                }
            });
            element.innerHTML = newHtml;
        });
    };

    // --------------------------------------------------------
    // 3. Three.js - 粒子 + 巨大3Dテキスト
    // --------------------------------------------------------
    const initThreeJS = () => {
        const canvas = document.querySelector('#webgl-canvas');
        const heroSection = document.querySelector('#hero');
        if (!canvas || !heroSection) return;

        // シーン
        const scene = new THREE.Scene();
        scene.background = new THREE.Color(0x0b0b0b);
        scene.fog = new THREE.FogExp2(0x0b0b0b, 0.002);

        const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
        camera.position.z = 100;

        const renderer = new THREE.WebGLRenderer({
            canvas: canvas,
            antialias: false,
            alpha: true,
            powerPreference: "high-performance"
        });
        renderer.setSize(window.innerWidth, window.innerHeight);
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

        // --- A. 粒子エフェクト ---
        const particleGeometry = new THREE.BufferGeometry();
        const count = 1000;
        const positions = new Float32Array(count * 3);
        const colors = new Float32Array(count * 3);
        const color1 = new THREE.Color(0x3399ff);
        const color2 = new THREE.Color(0xffffff);

        for (let i = 0; i < count; i++) {
            positions[i * 3] = (Math.random() - 0.5) * 200;
            positions[i * 3 + 1] = (Math.random() - 0.5) * 100;
            positions[i * 3 + 2] = (Math.random() - 0.5) * 200;
            const mixedColor = Math.random() > 0.5 ? color1 : color2;
            colors[i * 3] = mixedColor.r;
            colors[i * 3 + 1] = mixedColor.g;
            colors[i * 3 + 2] = mixedColor.b;
        }
        particleGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        particleGeometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        const particleMaterial = new THREE.PointsMaterial({
            size: 0.8, vertexColors: true, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending
        });
        const particles = new THREE.Points(particleGeometry, particleMaterial);
        scene.add(particles);

        // --- B. 3Dテキスト (巨大化 & ワイヤーフレーム) ---
        let textMesh;
        const fontLoader = new THREE.FontLoader();
        
        fontLoader.load('https://unpkg.com/three@0.128.0/examples/fonts/helvetiker_bold.typeface.json', (font) => {
            const textGeometry = new THREE.TextGeometry('poralized', {
                font: font,
                size: 28,      // ★サイズ倍増 (14 -> 28)
                height: 1,     
                curveSegments: 6,
                bevelEnabled: true,
                bevelThickness: 0.2,
                bevelSize: 0.1,
                bevelSegments: 3
            });
            textGeometry.computeBoundingBox();
            const centerOffset = - 0.5 * ( textGeometry.boundingBox.max.x - textGeometry.boundingBox.min.x );
            textGeometry.translate(centerOffset, 0, 0);

            const textMaterial = new THREE.MeshBasicMaterial({
                color: 0x3399ff,
                transparent: true,
                opacity: 0.12,     // 巨大なので少し薄くしてバランス調整
                wireframe: true,   // ワイヤーフレーム維持
                blending: THREE.AdditiveBlending
            });

            textMesh = new THREE.Mesh(textGeometry, textMaterial);
            
            // 巨大化した分、位置を微調整 (Z軸は奥のまま)
            textMesh.position.set(0, 5, -70); 
            scene.add(textMesh);
        });

        // インタラクション
        let mouseX = 0, mouseY = 0;
        const windowHalfX = window.innerWidth / 2;
        const windowHalfY = window.innerHeight / 2;
        document.addEventListener('mousemove', (event) => {
            mouseX = (event.clientX - windowHalfX);
            mouseY = (event.clientY - windowHalfY);
        });

        let isHeroVisible = true;
        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => { isHeroVisible = entry.isIntersecting; });
        });
        observer.observe(heroSection);

        // アニメーションループ
        const animate = () => {
            requestAnimationFrame(animate);
            if (!isHeroVisible) return;

            particles.rotation.y += 0.002;
            particles.rotation.y += 0.05 * (mouseX * 0.001 - particles.rotation.y);
            particles.rotation.x += 0.05 * (mouseY * 0.001 - particles.rotation.x);

            if (textMesh) {
                // ゆっくり雄大に動く
                textMesh.rotation.y = Math.sin(Date.now() * 0.0003) * 0.08; 
                textMesh.rotation.x = Math.cos(Date.now() * 0.0003) * 0.04;
                
                textMesh.position.x += 0.05 * (mouseX * 0.01 - textMesh.position.x);
                textMesh.position.y += 0.05 * (-mouseY * 0.01 + 5 - textMesh.position.y);
            }
            renderer.render(scene, camera);
        };
        animate();

        window.addEventListener('resize', () => {
            camera.aspect = window.innerWidth / window.innerHeight;
            camera.updateProjectionMatrix();
            renderer.setSize(window.innerWidth, window.innerHeight);
        });
        setTimeout(() => { canvas.style.opacity = 1; }, 500);
    };

    // --------------------------------------------------------
    // 4. アニメーション実行 (Topページ用 - スロー調整版)
    // --------------------------------------------------------
    if (document.querySelector('#hero')) {
        initThreeJS();
        splitTextToChars('.js-split-text');

        // ★全体的にゆっくりにする設定
        const tl = gsap.timeline({ delay: 0.5 }); // 開始を少し遅らせる(0.2->0.5)

        // サブタイトル
        tl.fromTo(".hero-sub", 
            { x: -30, opacity: 0 },
            { x: 0, opacity: 1, duration: 1.5, ease: "power3.out" }, // 時間延長
            0.5
        );

        // メインタイトル (一文字ずつ)
        tl.to(".hero-title .char", {
            y: 0, 
            opacity: 1, 
            filter: "blur(0px)",
            duration: 1.5,   // 1文字あたりのアニメーション時間を延長
            stagger: 0.1,    // ★文字が出る間隔を倍に (0.05 -> 0.1)
            ease: "power4.out"
        }, 1.2); // 開始タイミングを遅らせる

        // リード文・ボタン
        tl.fromTo([".hero-lead", ".hero-cta"],
            { y: 30, opacity: 0 },
            { y: 0, opacity: 1, duration: 1.5, stagger: 0.3, ease: "power2.out" }, // ゆったり
            3.5 // メインタイトルが出終わった頃に開始
        );

        // スクロールダウン
        tl.fromTo(".scroll-down",
            { y: -10, opacity: 0 },
            { y: 0, opacity: 1, duration: 1.0 },
            4.5
        );
    }

    // その他フェードインなど
    const fadeElements = document.querySelectorAll('.fade-in-section');
    fadeElements.forEach(element => {
        gsap.fromTo(element, { y: 50, autoAlpha: 0 }, {
            y: 0, autoAlpha: 1, duration: 1.0, ease: "power2.out", // こちらも少しゆったりに
            scrollTrigger: { trigger: element, start: "top 85%", toggleActions: "play none none reverse" }
        });
    });
    
    const parallaxImages = document.querySelectorAll('.parallax-img');
    parallaxImages.forEach(img => {
        gsap.to(img, { y: -80, ease: "none",
            scrollTrigger: { trigger: img.closest('section'), start: "top bottom", end: "bottom top", scrub: true }
        });
    });
    
    const visualPlaceholders = document.querySelectorAll('.visual-placeholder, .tech-img-placeholder');
    visualPlaceholders.forEach(target => {
        gsap.to(target, {
            yPercent: -10, ease: "none",
            scrollTrigger: { trigger: target, start: "top bottom", end: "bottom top", scrub: true }
        });
    });
});