#include <bits/stdc++.h>
using namespace std;

int main() {
    int N;
    cin >> N;
    bool found = false;
    for (int x = 0; x <= N / 5; ++x) {
        for (int y = 0; y <= (N - x); ++y) {
            int z = N - x - y;
            if (z % 3 != 0) continue;
            if (5 * x + 3 * y + z / 3 == N) {
                cout << x << ' ' << y << ' ' << z << '\n';
                found = true;
            }
        }
    }
    if (!found) cout << "NONE\n";
    return 0;
}
