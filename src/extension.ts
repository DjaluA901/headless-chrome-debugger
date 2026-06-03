import puppeteer from 'puppeteer-core';
import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';

export function activate(context: vscode.ExtensionContext) {
    const outputChannel = vscode.window.createOutputChannel('Headless Chrome Debugger');

    function getChromePath(): string {
        const commonPaths = [
            'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
            'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
            '/usr/bin/google-chrome',
            '/usr/bin/chromium-browser',
            '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
        ];
        for (const p of commonPaths) {
            if (fs.existsSync(p)) return p;
        }
        throw new Error('Chrome executable not found. Please install Chrome or Chromium.');
    }

    async function launchBrowser() {
        const chromePath = getChromePath();
        const browser = await puppeteer.launch({
            executablePath: chromePath,
            headless: true,
            args: ['--no-sandbox', '--disable-setuid-sandbox']
        });
        return browser;
    }

    // Capture Screenshot
    const screenshotCmd = vscode.commands.registerCommand('headless-chrome.captureScreenshot', async () => {
        try {
            const config = vscode.workspace.getConfiguration('headlessChrome');
            let url = await vscode.window.showInputBox({ prompt: 'Enter URL', value: config.get<string>('defaultUrl') });
            if (!url) return;
            let screenshotPath = config.get<string>('screenshotPath') || '';
            screenshotPath = screenshotPath.replace('${workspaceFolder}', vscode.workspace.workspaceFolders?.[0]?.uri.fsPath || '');
            if (!screenshotPath) {
                screenshotPath = path.join(vscode.workspace.workspaceFolders?.[0]?.uri.fsPath || '', 'screenshot.png');
            }

            outputChannel.clear();
            outputChannel.show();
            outputChannel.appendLine(`[INFO] Launching headless Chrome...`);
            const browser = await launchBrowser();
            const page = await browser.newPage();
            await page.goto(url, { waitUntil: 'networkidle2' });
            await page.screenshot({ path: screenshotPath, fullPage: true });
            await browser.close();
            outputChannel.appendLine(`[SUCCESS] Screenshot saved to ${screenshotPath}`);
            vscode.window.showInformationMessage(`Screenshot saved to ${screenshotPath}`);
        } catch (err: any) {
            vscode.window.showErrorMessage(`Screenshot failed: ${err.message}`);
            outputChannel.appendLine(`[ERROR] ${err.message}`);
        }
    });

    // Record Performance Trace
    const traceCmd = vscode.commands.registerCommand('headless-chrome.recordPerformanceTrace', async () => {
        try {
            const config = vscode.workspace.getConfiguration('headlessChrome');
            let url = await vscode.window.showInputBox({ prompt: 'Enter URL', value: config.get<string>('defaultUrl') });
            if (!url) return;
            let tracePath = config.get<string>('tracePath') || '';
            tracePath = tracePath.replace('${workspaceFolder}', vscode.workspace.workspaceFolders?.[0]?.uri.fsPath || '');
            if (!tracePath) {
                tracePath = path.join(vscode.workspace.workspaceFolders?.[0]?.uri.fsPath || '', 'trace.json');
            }

            outputChannel.clear();
            outputChannel.show();
            outputChannel.appendLine(`[INFO] Launching headless Chrome...`);
            const browser = await launchBrowser();
            const page = await browser.newPage();
            await page.tracing.start({ path: tracePath, screenshots: true, categories: ['devtools.timeline'] });
            await page.goto(url, { waitUntil: 'networkidle2' });
            await page.tracing.stop();
            await browser.close();
            outputChannel.appendLine(`[SUCCESS] Trace saved to ${tracePath}`);
            vscode.window.showInformationMessage(`Performance trace saved to ${tracePath}`);
        } catch (err: any) {
            vscode.window.showErrorMessage(`Trace failed: ${err.message}`);
            outputChannel.appendLine(`[ERROR] ${err.message}`);
        }
    });

    // Get Console Logs
    const consoleCmd = vscode.commands.registerCommand('headless-chrome.getConsoleLogs', async () => {
        try {
            const config = vscode.workspace.getConfiguration('headlessChrome');
            let url = await vscode.window.showInputBox({ prompt: 'Enter URL', value: config.get<string>('defaultUrl') });
            if (!url) return;

            outputChannel.clear();
            outputChannel.show();
            outputChannel.appendLine(`[INFO] Launching headless Chrome...`);
            const browser = await launchBrowser();
            const page = await browser.newPage();
            const logs: string[] = [];
            page.on('console', (msg: any) => logs.push(`[${msg.type()}] ${msg.text()}`));
            await page.goto(url, { waitUntil: 'networkidle2' });
            await browser.close();
            outputChannel.appendLine(`[INFO] Console logs for ${url}:`);
            logs.forEach(log => outputChannel.appendLine(log));
            if (logs.length === 0) outputChannel.appendLine('[INFO] No console messages.');
            vscode.window.showInformationMessage(`Captured ${logs.length} console messages.`);
        } catch (err: any) {
            vscode.window.showErrorMessage(`Console capture failed: ${err.message}`);
            outputChannel.appendLine(`[ERROR] ${err.message}`);
        }
    });

    context.subscriptions.push(screenshotCmd, traceCmd, consoleCmd);
}

export function deactivate() {}