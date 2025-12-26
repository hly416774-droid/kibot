const { fork } = require('child_process');
const { join } = require('path');
const fs = require('fs-extra');
const chalk = require('chalk');
const logger = require('./utils/console');

const violet = chalk.hex('#9B30FF'); // بنفسجي فاخر
const pink = chalk.hex('#FF69B4');

const maxRetries = 3;
const retryDelay = 5000;

let isRunning = false;
let retryCount = 0;

// 💠 واجهة فاخرة بتوقيع ريكلس
function showFancyHeader() {
    console.clear();
    console.log(violet('╔════════════════════════════════════════════════════════════════════════╗'));
    console.log(violet('║') + pink.bold('       ♛ 𝑹𝑬𝑲𝑳𝑬𝑺 ┃ 𝑷𝑶𝑾𝑬𝑹𝑬𝑫 𝑩𝒀 𝑹𝑬𝑲𝑳𝑬𝑺 ♛                      ') + violet('║'));
    console.log(violet('║') + pink('      بوت مراقبة مطور للنخبة، صُمم بإتقان تحت راية ريكلس 🛡️        ') + violet('║'));
    console.log(violet('╠════════════════════════ ⚜️ SYSTEM INITIATION ⚜️ ═══════════════════════╣'));
    console.log(violet('║') + chalk.hex('#DA70D6').bold('        🚀 جاري تحميل النظام... الرجاء التحقق من الاتصال         ') + violet('║'));
    console.log(violet('╚════════════════════════════════════════════════════════════════════════╝\n'));
}

function handleConnection(retry = 0) {
    const currentPath = process.cwd();
    const connectionFolder = join(currentPath, 'ملف_الاتصال');

    if (!fs.existsSync(connectionFolder)) {
        logger.warn(violet('📁 لم يتم العثور على مجلد الاتصال... سيتم المتابعة anyway.'));
    }

    if (isRunning) return;
    isRunning = true;

    showFancyHeader();

    const child = fork(join(__dirname, 'main.js'), [], {
        stdio: ['inherit', 'inherit', 'inherit', 'ipc'],
        env: {
            ...process.env,
            CONNECTION_FOLDER: connectionFolder
        }
    });

    child.on('message', (data) => {
        if (data === 'ready') {
            retryCount = 0;
            logger.success(violet('✅ تم تهيئة بوت ANASTASIA بنجاح!'));
        } else if (data === 'reset') {
            logger.warn(violet('🔄 البوت طلب إعادة تشغيل...'));
            child.kill();
            setTimeout(() => handleConnection(0), 2000);
        } else if (data === 'uptime') {
            child.send(process.uptime());
        }
    });

    child.on('exit', async (code) => {
        isRunning = false;

        if (code === 0) {
            logger.info(violet('👋 تم إغلاق البوت بسلاسة.'));
            return;
        }

        if (code === 429) {
            logger.warn(violet('⏳ تجاوز معدل الاستخدام. الانتظار 10 ثواني...'));
            await delay(10000);
            return handleConnection(retry);
        }

        if (retry < maxRetries) {
            retry++;
            logger.warn(violet(`⚠️ إعادة المحاولة ${retry}/${maxRetries} بعد ${retryDelay / 1000} ثواني...`));
            await delay(retryDelay);
            handleConnection(retry);
        } else {
            logger.error(pink('❌ توقف: تم تجاوز الحد الأقصى لمحاولات التشغيل.'));
            process.exit(1);
        }
    });

    child.on('error', (err) => {
        isRunning = false;
        logger.error(pink(`❌ خطأ في العملية: ${err}`));
        if (retry < maxRetries) {
            retry++;
            setTimeout(() => handleConnection(retry), retryDelay);
        }
    });

    setTimeout(() => {
        if (!child.connected) {
            logger.error(pink('❌ لم يتم الاتصال بالبوت خلال المهلة (10 ثواني).'));
            child.kill();
            handleConnection(retry + 1);
        }
    }, 10000);
}

function delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

process.on('SIGINT', () => process.exit());

process.on('uncaughtException', (err) => {
    if (err.code === 'ECONNRESET' || err.code === 'rate-overlimit') {
        logger.warn(violet('⚠️ تم تجاهل خطأ معروف.'));
        return;
    }
    logger.error(pink('❌ خطأ غير متوقع:'), err);
});

process.on('unhandledRejection', (reason) => {
    if (reason?.code === 429) {
        logger.warn(violet('⚠️ تم تجاوز الحد... جاري التهدئة'));
        return;
    }
    logger.error(pink('❌ رفض غير معالج:'), reason);
});

logger.info(violet('📦 بدء تشغيل نظام ANASTASIA...'));
handleConnection();