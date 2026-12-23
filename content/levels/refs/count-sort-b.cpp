#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n, k;
    cin >> n >> k;
    int cnt[101] = {0};
    for (int i = 0; i < n; ++i) {
        int x;
        cin >> x;
        ++cnt[x];
    }
    int mode = 0, modeCnt = -1;
    int pref = 0, kth = 0;
    bool found = false;
    for (int i = 0; i <= 100; ++i) {
        if (cnt[i] > modeCnt) {
            modeCnt = cnt[i];
            mode = i;
        }
        pref += cnt[i];
        if (!found && pref >= k) {
            kth = i;
            found = true;
        }
    }
    cout << mode << ' ' << modeCnt << ' ' << kth << '\n';
    return 0;
}
