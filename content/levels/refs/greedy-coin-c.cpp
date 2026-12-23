#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    cin >> n;
    int c5 = 0, c10 = 0;
    for (int i = 1; i <= n; ++i) {
        int x;
        cin >> x;
        if (x == 5) {
            ++c5;
        } else if (x == 10) {
            if (c5 == 0) {
                cout << "NO " << i << '\n';
                return 0;
            }
            --c5;
            ++c10;
        } else {
            if (c10 > 0 && c5 > 0) {
                --c10;
                --c5;
            } else if (c5 >= 3) {
                c5 -= 3;
            } else {
                cout << "NO " << i << '\n';
                return 0;
            }
        }
    }
    cout << "YES\n";
    return 0;
}
