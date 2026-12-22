import { Component, OnInit } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { environment } from '../environments/environment';
import { resetDemoDb } from './demo/demo-backend.interceptor';
import { DEMO_ADMIN_EMAIL, DEMO_MEMBER_EMAIL, DEMO_PASSWORD } from './demo/demo-data';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss'
})
export class AppComponent implements OnInit {
  // 線上展示提示列：只在 GitHub Pages 版本顯示，告訴訪客資料是示範用與示範帳號
  readonly isDemo = environment.useDemoBackend;
  readonly demoAccounts = { admin: DEMO_ADMIN_EMAIL, member: DEMO_MEMBER_EMAIL, password: DEMO_PASSWORD };

  /** 清除瀏覽器裡的示範資料並重新載入，回到初始的 6 份問卷 */
  resetDemo(): void {
    resetDemoDb();
    localStorage.removeItem('currentUser');
    localStorage.removeItem('isAdmin');
    localStorage.removeItem('userRole');
    window.location.reload();
  }

  ngOnInit(): void {
    // 應用程式初始化時，自動植入測試帳號資料
    this.seedTestAccount();
  }

  /**
   * 植入開發者專用的測試帳號至 LocalStorage
   * 功用：確保開發者無需註冊即可直接登入測試，且此帳號在清理 LocalStorage 後重整頁面會再次生成。
   */
  private seedTestAccount(): void {
    const testAccount = {
      account: 'test@gmail.com', // 全域通用測試管理員帳號
      name: '超級管理員',        // 顯示名稱
      password: '123456789'      // 預設密碼 (9位數)
    };

    let storedUsers = JSON.parse(localStorage.getItem('survey_users') || '[]');
    
    // 移除舊有的 test@gmail.com (如果有)，確保以最新的憑證為準
    storedUsers = storedUsers.filter((u: any) => u.account !== testAccount.account);
    
    // 將最新的管理員帳號加入列表
    storedUsers.push(testAccount);
    localStorage.setItem('survey_users', JSON.stringify(storedUsers));
  }
}
