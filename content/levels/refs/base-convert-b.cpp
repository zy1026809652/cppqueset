#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    unsigned long long n;
    int b;
    cin >> n >> b;
    if (n == 0) {
        cout << "0\n";
        return 0;
    }
    const char digits[] = "0123456789ABCDEF";
    string s;
    while (n > 0) {
        s.push_back(digits[n % b]);
        n /= b;
    }
    reverse(s.begin(), s.end());
    cout << s << '\n';
    return 0;
}
